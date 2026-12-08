/**
 * Precios de TCGplayer publicados a diario por TCGCSV (https://tcgcsv.com), gratis y sin clave.
 * Módulo puro y sin imports: lo usan la app (`refreshPrices.ts`) y el script
 * `scripts/import-prices.mjs` (Node lo importa directamente como .ts).
 */

export const TCGCSV_BASE = 'https://tcgcsv.com/tcgplayer';
/** Categoría «Riftbound League of Legends Trading Card Game» en TCGplayer. */
export const RIFTBOUND_CATEGORY_ID = 89;
/**
 * TCGCSV (CloudFront) responde 401 a peticiones sin User-Agent propio, incluido el de
 * Android (`okhttp/…`): hay que identificarse siempre.
 */
export const TCGCSV_HEADERS = { 'User-Agent': 'RiftScan/1.0 (Riftbound fan app)', Accept: 'application/json' } as const;

export interface TcgcsvGroup {
  groupId: number;
  abbreviation: string | null;
  name: string;
}

export interface TcgcsvPriceRecord {
  productId: number;
  lowPrice: number | null;
  midPrice: number | null;
  highPrice: number | null;
  marketPrice: number | null;
  subTypeName: string;
}

/** Precio de un producto de TCGplayer en céntimos de USD. */
export interface ProductPrice {
  normalCents: number | null;
  foilCents: number | null;
}

export const groupsUrl = (): string => `${TCGCSV_BASE}/${RIFTBOUND_CATEGORY_ID}/groups`;
export const pricesUrl = (groupId: number): string => `${TCGCSV_BASE}/${RIFTBOUND_CATEGORY_ID}/${groupId}/prices`;
export const lastUpdatedUrl = (): string => 'https://tcgcsv.com/last-updated.txt';

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Dólares → céntimos enteros. Valores ausentes, no numéricos o ≤ 0 → null. */
export function toCents(usd: unknown): number | null {
  if (!isFiniteNumber(usd) || usd <= 0) return null;
  return Math.round(usd * 100);
}

/** Precio de referencia de un registro: el de mercado; si falta, el medio; si no, el mínimo. */
export function recordPriceCents(r: Pick<TcgcsvPriceRecord, 'marketPrice' | 'midPrice' | 'lowPrice'>): number | null {
  return toCents(r.marketPrice) ?? toCents(r.midPrice) ?? toCents(r.lowPrice);
}

/** Valida la respuesta `{ results: [...] }` de TCGCSV y descarta registros mal formados. */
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
    (g): g is TcgcsvGroup =>
      typeof g === 'object' && g !== null && Number.isInteger((g as TcgcsvGroup).groupId),
  );
}

/**
 * Agrupa los registros por producto: el subtipo «Normal» va a `normalCents` y cualquier
 * variante foil («Foil», «Holofoil»…) a `foilCents`.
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
