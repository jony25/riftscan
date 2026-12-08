import type { Card } from '@/types/domain';

import type { Db, SqlParam } from '../types';
import { CARD_COLUMNS, mapCard, type CardRow } from './mappers';

/** Precio de un producto de TCGplayer en céntimos de USD (ver `features/prices/tcgcsv.ts`). */
export interface SnapshotPrice {
  normalCents: number | null;
  foilCents: number | null;
}

export interface PricePoint {
  date: string;
  cents: number;
}

export interface TrendingCard {
  card: Card;
  /** Precio de referencia actual y el de la fecha base, en céntimos. */
  currentCents: number;
  previousCents: number;
  /** Variación relativa: 0.25 = +25 %. */
  change: number;
}

export interface Trends {
  /** Fechas comparadas (YYYY-MM-DD); null si aún no hay dos fotos de precios. */
  fromDate: string | null;
  toDate: string | null;
  rising: TrendingCard[];
  falling: TrendingCard[];
}

const REFRESHED_AT_KEY = 'prices_checked_at';
/** 3 columnas por fila → 300 filas = 900 parámetros (límite clásico de SQLite: 999). */
const HISTORY_BATCH = 300;

/**
 * Precio de referencia de una carta: el normal; si solo existe en foil, el foil.
 * En SQL: COALESCE(normal, foil). Mantener ambos en sincronía.
 */
export function referencePriceCents(card: Pick<Card, 'priceNormalCents' | 'priceFoilCents'>): number | null {
  return card.priceNormalCents ?? card.priceFoilCents;
}

/**
 * Guarda una foto de precios (por `tcgplayer_id`) con fecha `date`: la añade al historial y
 * actualiza los precios actuales de las cartas. Devuelve cuántas cartas tienen precio.
 */
export async function applyPriceSnapshot(
  db: Db,
  date: string,
  prices: ReadonlyMap<number, SnapshotPrice>,
): Promise<number> {
  const cards = await db.getAllAsync<{ id: string; tcgplayer_id: number }>(
    'SELECT id, tcgplayer_id FROM cards WHERE tcgplayer_id IS NOT NULL',
    [],
  );
  const rows: [string, number | null, number | null][] = [];
  for (const c of cards) {
    const p = prices.get(c.tcgplayer_id);
    if (p && (p.normalCents != null || p.foilCents != null)) rows.push([c.id, p.normalCents, p.foilCents]);
  }
  if (rows.length === 0) return 0;

  await db.withTransactionAsync(async () => {
    for (let i = 0; i < rows.length; i += HISTORY_BATCH) {
      const batch = rows.slice(i, i + HISTORY_BATCH);
      const params: SqlParam[] = [];
      for (const [id, normal, foil] of batch) params.push(id, date, normal, foil);
      await db.runAsync(
        `INSERT INTO price_history (card_id, date, normal_cents, foil_cents)
         VALUES ${batch.map(() => '(?, ?, ?, ?)').join(', ')}
         ON CONFLICT(card_id, date) DO UPDATE SET
           normal_cents = excluded.normal_cents, foil_cents = excluded.foil_cents`,
        params,
      );
    }
    await db.runAsync(
      `UPDATE cards SET
         price_normal_cents = ph.normal_cents,
         price_foil_cents = ph.foil_cents,
         price_updated_at = ph.date
       FROM price_history ph
       WHERE ph.card_id = cards.id AND ph.date = ?
         AND (cards.price_updated_at IS NULL OR substr(cards.price_updated_at, 1, 10) <= ph.date)`,
      [date],
    );
  });
  return rows.length;
}

/** Fecha más reciente con precios en el historial, o null. */
export async function getLatestPriceDate(db: Db): Promise<string | null> {
  const row = await db.getFirstAsync<{ d: string | null }>('SELECT MAX(date) AS d FROM price_history', []);
  return row?.d ?? null;
}

/** Cuándo comprobó la app por última vez si había precios nuevos (ISO), o null. */
export async function getPricesCheckedAt(db: Db): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', [REFRESHED_AT_KEY]);
  return row?.value ?? null;
}

export async function setPricesCheckedAt(db: Db, iso: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [REFRESHED_AT_KEY, iso],
  );
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Fecha base para comparar con `latest`: la más reciente que tenga al menos `days` días de
 * antigüedad; si el historial es más corto, la más antigua disponible. `dates` en orden descendente.
 */
export function pickBaseDate(dates: readonly string[], days: number): string | null {
  if (dates.length < 2) return null;
  const limit = addDays(dates[0], -days);
  return dates.find((d) => d <= limit) ?? dates[dates.length - 1];
}

/**
 * Cartas que más suben y más bajan de precio entre la última foto y la de hace ~`days` días.
 * Ignora cartas por debajo de `minCents` (los céntimos bailan mucho en porcentaje).
 */
export async function getTrends(
  db: Db,
  { days = 7, limit = 12, minCents = 100 }: { days?: number; limit?: number; minCents?: number } = {},
): Promise<Trends> {
  const dateRows = await db.getAllAsync<{ date: string }>(
    'SELECT DISTINCT date FROM price_history ORDER BY date DESC LIMIT 120',
    [],
  );
  const dates = dateRows.map((r) => r.date);
  const base = pickBaseDate(dates, days);
  if (!base) return { fromDate: null, toDate: dates[0] ?? null, rising: [], falling: [] };
  const latest = dates[0];

  const query = (order: 'DESC' | 'ASC', sign: '>' | '<') =>
    db.getAllAsync<CardRow & { cur: number; prev: number }>(
      `SELECT ${CARD_COLUMNS}, a.ref AS cur, b.ref AS prev
       FROM (SELECT card_id, COALESCE(normal_cents, foil_cents) AS ref FROM price_history WHERE date = ?) a
       JOIN (SELECT card_id, COALESCE(normal_cents, foil_cents) AS ref FROM price_history WHERE date = ?) b
         ON b.card_id = a.card_id
       JOIN cards c ON c.id = a.card_id
       WHERE a.ref IS NOT NULL AND b.ref > 0 AND MAX(a.ref, b.ref) >= ? AND a.ref ${sign} b.ref
       ORDER BY CAST(a.ref AS REAL) / b.ref ${order}, a.ref DESC
       LIMIT ?`,
      [latest, base, minCents, limit],
    );
  const toTrending = (r: CardRow & { cur: number; prev: number }): TrendingCard => ({
    card: mapCard(r),
    currentCents: r.cur,
    previousCents: r.prev,
    change: r.cur / r.prev - 1,
  });
  const [rising, falling] = await Promise.all([query('DESC', '>'), query('ASC', '<')]);
  return { fromDate: base, toDate: latest, rising: rising.map(toTrending), falling: falling.map(toTrending) };
}

/** Las cartas con mayor precio de referencia. */
export async function getMostValuable(db: Db, limit = 12): Promise<Card[]> {
  const rows = await db.getAllAsync<CardRow>(
    `SELECT ${CARD_COLUMNS} FROM cards c
     WHERE COALESCE(c.price_normal_cents, c.price_foil_cents) IS NOT NULL
     ORDER BY COALESCE(c.price_normal_cents, c.price_foil_cents) DESC, c.id
     LIMIT ?`,
    [limit],
  );
  return rows.map(mapCard);
}

/** Evolución del precio de referencia de una carta (orden cronológico). */
export async function getPriceHistory(db: Db, cardId: string, limit = 90): Promise<PricePoint[]> {
  const rows = await db.getAllAsync<{ date: string; cents: number }>(
    `SELECT date, cents FROM (
       SELECT date, COALESCE(normal_cents, foil_cents) AS cents FROM price_history
       WHERE card_id = ? AND COALESCE(normal_cents, foil_cents) IS NOT NULL
       ORDER BY date DESC LIMIT ?
     ) ORDER BY date`,
    [cardId, limit],
  );
  return rows;
}
