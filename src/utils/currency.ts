/** Los precios vienen de TCGplayer (vía TCGCSV) y se guardan en céntimos de USD. */
export const PRICE_CURRENCY = 'USD';

const usd = new Intl.NumberFormat('es-ES', { style: 'currency', currency: PRICE_CURRENCY });
const usdCompact = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: PRICE_CURRENCY,
  maximumFractionDigits: 0,
});

/** Formatea céntimos de USD. `null` → '—'. */
export function formatCents(cents: number | null | undefined): string {
  if (cents == null) return '—';
  return usd.format(cents / 100);
}

/** Sin decimales a partir de 100 $ (tarjetas compactas). */
export function formatCentsShort(cents: number | null | undefined): string {
  if (cents == null) return '—';
  return cents >= 10_000 ? usdCompact.format(cents / 100) : usd.format(cents / 100);
}

/** Variación relativa → «+12 %» / «−8,5 %». */
export function formatChange(change: number): string {
  const pct = change * 100;
  const abs = Math.abs(pct);
  const digits = abs < 10 ? 1 : 0;
  const text = abs.toLocaleString('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  return `${pct >= 0 ? '+' : '−'}${text} %`;
}
