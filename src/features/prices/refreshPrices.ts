import {
  applyPriceSnapshot,
  getLatestPriceDate,
  getPricesCheckedAt,
  setPricesCheckedAt,
  type SnapshotPrice,
} from '@/db/repositories/prices.repo';
import type { Db } from '@/db/types';

import {
  collectPrices,
  groupsUrl,
  lastUpdatedUrl,
  parseGroupsResponse,
  parsePriceResponse,
  pricesUrl,
  TCGCSV_HEADERS,
} from './tcgcsv';

/** TCGCSV publica una vez al día; no tiene sentido mirar más a menudo. */
export const REFRESH_INTERVAL_MS = 12 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;
const PARALLEL_REQUESTS = 4;

export type RefreshOutcome =
  | { kind: 'fresh' } // comprobado hace poco
  | { kind: 'up-to-date'; date: string | null } // TCGCSV no tiene nada más nuevo
  | { kind: 'updated'; date: string; cards: number };

type FetchFn = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<Pick<Response, 'ok' | 'status' | 'json' | 'text'>>;

interface Options {
  force?: boolean;
  now?: number;
  fetchFn?: FetchFn;
}

async function request(fetchFn: FetchFn, url: string): Promise<Pick<Response, 'json' | 'text'>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetchFn(url, { signal: controller.signal, headers: { ...TCGCSV_HEADERS } });
    if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/** Ejecuta `task` sobre `items` con como mucho `limit` a la vez. */
async function mapLimit<T, R>(items: readonly T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await task(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * Descarga los precios del día de TCGCSV y los guarda (precio actual + historial).
 * Sin `force`, no hace nada si ya se comprobó en las últimas 12 h. Lanza si falla la red:
 * la app sigue funcionando con los precios guardados.
 */
export async function refreshPrices(db: Db, { force = false, now = Date.now(), fetchFn = fetch }: Options = {}): Promise<RefreshOutcome> {
  if (!force) {
    const checkedAt = await getPricesCheckedAt(db);
    if (checkedAt && now - Date.parse(checkedAt) < REFRESH_INTERVAL_MS) return { kind: 'fresh' };
  }

  const remoteDate = (await (await request(fetchFn, lastUpdatedUrl())).text()).trim().slice(0, 10);
  const localDate = await getLatestPriceDate(db);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(remoteDate)) throw new Error(`Fecha de TCGCSV inesperada: ${remoteDate}`);
  if (localDate && remoteDate <= localDate) {
    await setPricesCheckedAt(db, new Date(now).toISOString());
    return { kind: 'up-to-date', date: localDate };
  }

  const groups = parseGroupsResponse(await (await request(fetchFn, groupsUrl())).json());
  const perGroup = await mapLimit(groups, PARALLEL_REQUESTS, async (g) =>
    parsePriceResponse(await (await request(fetchFn, pricesUrl(g.groupId))).json()),
  );
  const prices = new Map<number, SnapshotPrice>();
  for (const records of perGroup) for (const [id, p] of collectPrices(records)) prices.set(id, p);

  const cards = await applyPriceSnapshot(db, remoteDate, prices);
  await setPricesCheckedAt(db, new Date(now).toISOString());
  return { kind: 'updated', date: remoteDate, cards };
}
