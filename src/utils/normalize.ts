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

/** Finish the catalog writes after some printings' names: 'Akali - Rogue Assassin (Plated Legend)'. */
const FINISH_LABEL_RE = /\s*\((?:Foil )?Plated Legend\)$/;

/** The card's name without the finish label of a printing: 'Akali - Rogue Assassin (Plated Legend)' → 'Akali - Rogue Assassin'. */
export function stripFinishLabel(name: string): string {
  return name.replace(FINISH_LABEL_RE, '');
}

/**
 * Normalized name of the card a printing is (`cards.name_normalized`), without its finish label: a Plated
 * Legend is still the same card for search, decks and the scanner.
 */
export function normalizeCardName(name: string): string {
  return normalizeText(stripFinishLabel(name));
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
