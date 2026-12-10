/**
 * TCGplayer prices published daily by TCGCSV (https://tcgcsv.com), free and keyless.
 * Pure module with no imports: used by the app (`refreshPrices.ts`) and by the script
 * `scripts/import-prices.mjs` (Node imports it directly as .ts).
 */

export const TCGCSV_BASE = 'https://tcgcsv.com/tcgplayer';
/** The 'Riftbound League of Legends Trading Card Game' category on TCGplayer. */
export const RIFTBOUND_CATEGORY_ID = 89;
/**
 * TCGCSV (CloudFront) answers 401 to requests without a custom User-Agent, including
 * Android's (`okhttp/…`): always identify yourself.
 */
export const TCGCSV_HEADERS = { 'User-Agent': 'RiftScan/1.0 (Riftbound fan app)', Accept: 'application/json' } as const;

export interface TcgcsvGroup {
  groupId: number;
  abbreviation: string | null;
  name: string;
  /** ISO date and time the set was published on TCGplayer. */
  publishedOn?: string;
}

export interface TcgcsvPriceRecord {
  productId: number;
  lowPrice: number | null;
  midPrice: number | null;
  highPrice: number | null;
  marketPrice: number | null;
  subTypeName: string;
}

/** Price of a TCGplayer product in USD cents. */
export interface ProductPrice {
  normalCents: number | null;
  foilCents: number | null;
}

export const groupsUrl = (): string => `${TCGCSV_BASE}/${RIFTBOUND_CATEGORY_ID}/groups`;
export const pricesUrl = (groupId: number): string => `${TCGCSV_BASE}/${RIFTBOUND_CATEGORY_ID}/${groupId}/prices`;
export const productsUrl = (groupId: number): string => `${TCGCSV_BASE}/${RIFTBOUND_CATEGORY_ID}/${groupId}/products`;
export const lastUpdatedUrl = (): string => 'https://tcgcsv.com/last-updated.txt';

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Dollars → whole cents. Missing, non-numeric or ≤ 0 values → null. */
export function toCents(usd: unknown): number | null {
  if (!isFiniteNumber(usd) || usd <= 0) return null;
  return Math.round(usd * 100);
}

/** Reference price of a record: market; if missing, mid; otherwise low. */
export function recordPriceCents(r: Pick<TcgcsvPriceRecord, 'marketPrice' | 'midPrice' | 'lowPrice'>): number | null {
  return toCents(r.marketPrice) ?? toCents(r.midPrice) ?? toCents(r.lowPrice);
}

/** Validates TCGCSV's `{ results: [...] }` response and drops malformed records. */
export function parsePriceResponse(raw: unknown): TcgcsvPriceRecord[] {
  const results = (raw as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  return results.filter(
    (r): r is TcgcsvPriceRecord =>
      typeof r === 'object' &&
      r !== null &&
      Number.isInteger((r as TcgcsvPriceRecord).productId) &&
      typeof (r as TcgcsvPriceRecord).subTypeName === 'string',
  );
}

export function parseGroupsResponse(raw: unknown): TcgcsvGroup[] {
  const results = (raw as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  return results.filter(
    (g): g is TcgcsvGroup => typeof g === 'object' && g !== null && Number.isInteger((g as TcgcsvGroup).groupId),
  );
}

/**
 * Groups records by product: the 'Normal' subtype goes to `normalCents` and any
 * foil variant ('Foil', 'Holofoil'…) to `foilCents`.
 */
export function collectPrices(records: readonly TcgcsvPriceRecord[]): Map<number, ProductPrice> {
  const out = new Map<number, ProductPrice>();
  for (const r of records) {
    const cents = recordPriceCents(r);
    if (cents == null) continue;
    const entry = out.get(r.productId) ?? { normalCents: null, foilCents: null };
    if (/foil/i.test(r.subTypeName)) entry.foilCents = cents;
    else entry.normalCents = cents;
    out.set(r.productId, entry);
  }
  return out;
}
