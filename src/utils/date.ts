import { language as appLanguage, type Language } from '@/i18n';

const MONTHS: Record<Language, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
};

/**
 * “2026-12-08” (or a full ISO timestamp) → “Dec 8, 2026” / “8 dic 2026”; without the year when
 * `withYear` is false. Invalid input → ''.
 */
export function formatShortDate(iso: string | null | undefined, withYear = true, lang: Language = appLanguage): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return '';
  const month = MONTHS[lang][Number(m[2]) - 1];
  if (!month) return '';
  const day = Number(m[3]);
  if (lang === 'es') return withYear ? `${day} ${month} ${m[1]}` : `${day} ${month}`;
  return withYear ? `${month} ${day}, ${m[1]}` : `${month} ${day}`;
}

/** Today's date in local time, as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days between two YYYY-MM-DD dates (b − a). */
export function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/**
 * A UTC SQLite timestamp ('YYYY-MM-DD HH:MM:SS') shown in local time: “Dec 9, 11:34”, with the
 * year only when it isn't the current one. Invalid input → ''.
 */
export function formatDateTime(utc: string, lang: Language = appLanguage, now: Date = new Date()): string {
  const date = new Date(`${utc.trim().replace(' ', 'T')}${/(?:[zZ]|[+-]\d\d:?\d\d)$/.test(utc) ? '' : 'Z'}`);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const localDay = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const day = formatShortDate(localDay, date.getFullYear() !== now.getFullYear(), lang);
  return `${day}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
