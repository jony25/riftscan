import type { CardMatchEntry, DeckSection } from '@/types/domain';
import { maxSimilarity, similarity } from '@/utils/levenshtein';
import { makeCardId, normalizeText } from '@/utils/normalize';

import type { DecklistLine } from './parseDecklist';

/** Minimum similarity to accept a misspelled name. Stricter than the scanner: lists are typed, not read. */
export const DECK_NAME_MIN_SIMILARITY = 0.85;

/** Promo sets reprint cards from other sets; a plain name should resolve to the regular printing. */
const PROMO_SETS = new Set(['OPP', 'PR', 'JDG']);

export interface ResolvedDeckLine {
  section: DeckSection;
  quantity: number;
  rawName: string;
  cardId: string | null;
}

type Entry = Pick<CardMatchEntry, 'id' | 'setCode' | 'collectorNumber' | 'nameNormalized'>;

/** Regular printing first: no promo set, then plain numbers ('012' before '012a' or '229*'), then by set and number. */
function comparePrintings(a: Entry, b: Entry): number {
  const promo = Number(PROMO_SETS.has(a.setCode)) - Number(PROMO_SETS.has(b.setCode));
  if (promo) return promo;
  const plain = Number(!/^\d+$/.test(a.collectorNumber)) - Number(!/^\d+$/.test(b.collectorNumber));
  if (plain) return plain;
  return compareText(a.setCode, b.setCode) || compareCollectorNumbers(a.collectorNumber, b.collectorNumber);
}

// No localeCompare here: on Android, Hermes builds a Java Collator on every call, and sorting the catalog with it
// kept the deck editor's preview waiting for over 10 seconds.
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** '9' before '10' before '010a'; numbers without digits up front ('r01', 'sp1') go last, by text. */
export function compareCollectorNumbers(a: string, b: string): number {
  const na = Number.parseInt(a, 10);
  const nb = Number.parseInt(b, 10);
  if (Number.isNaN(na) || Number.isNaN(nb))
    return Number(Number.isNaN(na)) - Number(Number.isNaN(nb)) || compareText(a, b);
  return na - nb || compareText(a, b);
}

export interface DeckMatcher {
  resolve(line: Pick<DecklistLine, 'name' | 'setCode' | 'collectorNumber'>): string | null;
}

/** Builds a name/code lookup over the catalog index (the scanner's `getMatchIndex`). */
export function createDeckMatcher(catalog: readonly Entry[]): DeckMatcher {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const byName = new Map<string, Entry>();
  for (const entry of [...catalog].sort(comparePrintings)) {
    if (!byName.has(entry.nameNormalized)) byName.set(entry.nameNormalized, entry);
  }
  const names = [...byName.keys()];

  function byFuzzyName(name: string): Entry | null {
    let best: string | null = null;
    let bestScore = DECK_NAME_MIN_SIMILARITY;
    for (const candidate of names) {
      if (maxSimilarity(name, candidate) < bestScore) continue;
      const score = similarity(name, candidate);
      if (score >= bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    return best ? (byName.get(best) ?? null) : null;
  }

  return {
    resolve(line) {
      const name = normalizeText(line.name);
      if (line.setCode && line.collectorNumber) {
        const exact = byId.get(makeCardId(line.setCode.toUpperCase(), line.collectorNumber));
        // A code that disagrees with the name is probably a typo in the code: trust the name.
        if (exact && (!name || exact.nameNormalized === name)) return exact.id;
      }
      if (!name) return null;
      return (byName.get(name) ?? byFuzzyName(name))?.id ?? null;
    },
  };
}

/**
 * Resolves parsed lines to catalog cards and merges repeats of the same card in the same section
 * (e.g. a list that names a card twice). Unrecognized lines are kept with `cardId = null`.
 */
export function resolveDecklist(lines: readonly DecklistLine[], matcher: DeckMatcher): ResolvedDeckLine[] {
  const out: ResolvedDeckLine[] = [];
  const merged = new Map<string, ResolvedDeckLine>();
  for (const line of lines) {
    const cardId = matcher.resolve(line);
    const rawName = line.name || `${line.setCode}-${line.collectorNumber}`;
    const key = cardId ? `${line.section}|${cardId}` : null;
    const existing = key ? merged.get(key) : undefined;
    if (existing) {
      existing.quantity += line.quantity;
      continue;
    }
    const resolved: ResolvedDeckLine = { section: line.section, quantity: line.quantity, rawName, cardId };
    out.push(resolved);
    if (key) merged.set(key, resolved);
  }
  return out;
}

/** Section headers written by `formatDecklist`; `parseDecklist` reads them back. */
export const DECKLIST_HEADERS: Record<DeckSection, string> = {
  legend: 'Legend',
  champion: 'Champion',
  main: 'Main Deck',
  battlefield: 'Battlefields',
  rune: 'Runes',
  sideboard: 'Sideboard',
};

/** Writes entries back as a decklist (to edit it or share it), grouped by section. */
export function formatDecklist(entries: readonly { section: DeckSection; quantity: number; name: string }[]): string {
  const blocks: string[] = [];
  let current: DeckSection | null = null;
  let block: string[] = [];
  for (const e of entries) {
    if (e.section !== current) {
      if (block.length) blocks.push(block.join('\n'));
      current = e.section;
      block = [`${DECKLIST_HEADERS[e.section]}:`];
    }
    block.push(`${e.quantity} ${e.name}`);
  }
  if (block.length) blocks.push(block.join('\n'));
  return blocks.join('\n\n');
}
