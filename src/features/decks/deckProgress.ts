import { DECK_SECTIONS, type DeckEntry, type OwnedPrinting } from '@/types/domain';
import { normalizeCardName } from '@/utils/normalize';

export interface DeckLineProgress {
  entry: DeckEntry;
  owned: number;
  missing: number;
  /** Printings of this card in the collection (any set, foil or not), to find them. */
  printings: OwnedPrinting[];
}

export interface DeckProgress {
  lines: DeckLineProgress[];
  totalCards: number;
  ownedCards: number;
  missingCards: number;
  /** Cost of the missing copies at the reference price; cards without a price count as 0. */
  missingValueCents: number;
  /** Missing copies that have no price, so the cost is a lower bound. */
  missingWithoutPrice: number;
  /** Lines that didn't match any card. */
  unresolved: DeckEntry[];
}

const SECTION_ORDER = new Map(DECK_SECTIONS.map((s, i) => [s, i]));

/**
 * Owned vs missing for each deck line. Ownership is by card name: any printing counts.
 * When a card appears in several sections (main deck and sideboard), the copies you own are
 * assigned in section order, so the main deck is filled first.
 * `ownedByName` maps a normalized card name to the printings in the collection.
 */
export function computeDeckProgress(
  entries: readonly DeckEntry[],
  ownedByName: ReadonlyMap<string, readonly OwnedPrinting[]>,
): DeckProgress {
  const available = new Map<string, number>();
  for (const [name, printings] of ownedByName) {
    available.set(
      name,
      printings.reduce((sum, p) => sum + p.quantity, 0),
    );
  }

  const ordered = [...entries].sort(
    (a, b) => (SECTION_ORDER.get(a.section) ?? 0) - (SECTION_ORDER.get(b.section) ?? 0) || a.position - b.position,
  );
  const progress: DeckProgress = {
    lines: [],
    totalCards: 0,
    ownedCards: 0,
    missingCards: 0,
    missingValueCents: 0,
    missingWithoutPrice: 0,
    unresolved: [],
  };

  for (const entry of ordered) {
    progress.totalCards += entry.quantity;
    if (!entry.card) {
      progress.unresolved.push(entry);
      progress.missingCards += entry.quantity;
      continue;
    }
    const name = normalizeCardName(entry.card.name);
    const left = available.get(name) ?? 0;
    const owned = Math.min(entry.quantity, left);
    available.set(name, left - owned);
    const missing = entry.quantity - owned;
    const price = entry.card.priceNormalCents ?? entry.card.priceFoilCents;

    progress.ownedCards += owned;
    progress.missingCards += missing;
    if (price == null) progress.missingWithoutPrice += missing;
    else progress.missingValueCents += missing * price;
    progress.lines.push({ entry, owned, missing, printings: [...(ownedByName.get(name) ?? [])] });
  }
  return progress;
}

/** Missing cards as a decklist ('2 Name' per line), ready to paste into a store's wants list. */
export function missingCardsList(progress: DeckProgress): string {
  const totals = new Map<string, number>();
  for (const line of progress.lines) {
    if (line.missing > 0 && line.entry.card) {
      totals.set(line.entry.card.name, (totals.get(line.entry.card.name) ?? 0) + line.missing);
    }
  }
  for (const entry of progress.unresolved) {
    totals.set(entry.rawName, (totals.get(entry.rawName) ?? 0) + entry.quantity);
  }
  return [...totals].map(([name, qty]) => `${qty} ${name}`).join('\n');
}
