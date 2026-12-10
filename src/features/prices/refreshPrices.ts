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

const HOUR_MS = 60 * 60 * 1000;
/** TCGCSV publishes once a day, a few minutes after 20:00 UTC (21:00 or 22:00 in Spain). */
const PUBLISH_HOUR_UTC = 20;
/** Check at least this often, whatever the schedule says. */
export const REFRESH_INTERVAL_MS = 12 * HOUR_MS;
/** Never check more often than this: once the new day is due, retry hourly until it's out. */
export const RETRY_INTERVAL_MS = HOUR_MS;
const REQUEST_TIMEOUT_MS = 15_000;
const PARALLEL_REQUESTS = 4;

export type RefreshOutcome =
  | { kind: 'fresh' } // checked recently and nothing new is due yet
  | { kind: 'up-to-date'; date: string | null } // TCGCSV has nothing newer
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

/** Runs `task` over `items` with at most `limit` at a time. */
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
 * Whether it's worth asking TCGCSV for new prices. Prices for the day after `latestDate` are
 * due from 20:00 UTC that day: from then on, check (at most hourly) until they arrive, so the app
 * picks them up right away instead of up to 12 h later. Between publications, check every 12 h.
 */
export function shouldCheckPrices(now: number, checkedAt: string | null, latestDate: string | null): boolean {
  const sinceCheck = checkedAt ? now - Date.parse(checkedAt) : Number.NaN;
  // Never checked, unreadable, or the clock went back.
  if (!(sinceCheck >= 0)) return true;
  if (sinceCheck < RETRY_INTERVAL_MS) return false;
  if (sinceCheck >= REFRESH_INTERVAL_MS || !latestDate) return true;
  const nextPublication = Date.parse(`${latestDate.slice(0, 10)}T00:00:00Z`) + (24 + PUBLISH_HOUR_UTC) * HOUR_MS;
  return !(now < nextPublication);
}

/**
 * Downloads today's prices from TCGCSV and stores them (current price + history).
 * Without `force`, does nothing unless `shouldCheckPrices` says new prices may be out. Throws on
 * network errors: the app keeps working with the stored prices.
 */
export async function refreshPrices(
  db: Db,
  { force = false, now = Date.now(), fetchFn = fetch }: Options = {},
): Promise<RefreshOutcome> {
  const localDate = await getLatestPriceDate(db);
  if (!force && !shouldCheckPrices(now, await getPricesCheckedAt(db), localDate)) return { kind: 'fresh' };

  const remoteDate = (await (await request(fetchFn, lastUpdatedUrl())).text()).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(remoteDate)) throw new Error(`Unexpected TCGCSV date: ${remoteDate}`);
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
