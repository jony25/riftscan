/**
 * Normalizes text for search and fuzzy matching:
 * lowercase, no accents/diacritics, only [a-z0-9] and single spaces.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Pads the collector number to 3 digits, keeping suffixes:
 * '7a' → '007a' (alternate art), '229*' → '229*' (signed).
 */
export function padCollectorNumber(raw: string): string {
  const match = /^(\d+)([a-z]?)(\*?)$/i.exec(raw.trim());
  if (!match) return raw.trim();
  return match[1].padStart(3, '0') + match[2].toLowerCase() + match[3];
}

export function makeCardId(setCode: string, collectorNumber: string): string {
  return `${setCode.toUpperCase()}-${padCollectorNumber(collectorNumber)}`;
}
