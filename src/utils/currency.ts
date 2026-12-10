import { language as appLanguage, LOCALES, type Language } from '@/i18n';

/** Prices come from TCGplayer (via TCGCSV) and are stored as USD cents. */
export const PRICE_CURRENCY = 'USD';

interface Formatters {
  full: Intl.NumberFormat;
  compact: Intl.NumberFormat;
  percent: [Intl.NumberFormat, Intl.NumberFormat]; // 0 and 1 decimals
}

const cache = new Map<Language, Formatters>();

function formatters(lang: Language): Formatters {
  let f = cache.get(lang);
  if (!f) {
    const locale = LOCALES[lang];
    const percent = (digits: number) =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
    f = {
      full: new Intl.NumberFormat(locale, { style: 'currency', currency: PRICE_CURRENCY }),
      compact: new Intl.NumberFormat(locale, { style: 'currency', currency: PRICE_CURRENCY, maximumFractionDigits: 0 }),
      percent: [percent(0), percent(1)],
    };
    cache.set(lang, f);
  }
  return f;
}

/** Formats USD cents. `null` → '—'. */
export function formatCents(cents: number | null | undefined, lang: Language = appLanguage): string {
  if (cents == null) return '—';
  return formatters(lang).full.format(cents / 100);
}

/** No decimals from $100 up (compact tiles). */
export function formatCentsShort(cents: number | null | undefined, lang: Language = appLanguage): string {
  if (cents == null) return '—';
  const f = formatters(lang);
  return cents >= 10_000 ? f.compact.format(cents / 100) : f.full.format(cents / 100);
}

/** Relative change → “+12%” / “−8.5%” (Spanish: “+12 %” / “−8,5 %”). */
export function formatChange(change: number, lang: Language = appLanguage): string {
  const pct = change * 100;
  const abs = Math.abs(pct);
  const text = formatters(lang).percent[abs < 10 ? 1 : 0].format(abs);
  return `${pct >= 0 ? '+' : '−'}${text}${lang === 'es' ? ' %' : '%'}`;
}

/** Formats a whole number with the language's digit grouping (1,320 / 1320). */
export function formatCount(n: number, lang: Language = appLanguage): string {
  return formatters(lang).percent[0].format(n);
}
