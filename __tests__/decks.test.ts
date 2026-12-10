/** @jest-environment node */
import { runMigrations } from '@/db/migrate';
import { getMatchIndex } from '@/db/repositories/cards.repo';
import { addToCollection } from '@/db/repositories/collection.repo';
import {
  createDeck,
  deleteDeck,
  getDeck,
  getOwnedPrintingsByName,
  listDecks,
  updateDeck,
} from '@/db/repositories/decks.repo';
import { seedCatalog } from '@/db/seed/seed';
import { computeDeckProgress, missingCardsList } from '@/features/decks/deckProgress';
import {
  compareCollectorNumbers,
  createDeckMatcher,
  formatDecklist,
  resolveDecklist,
} from '@/features/decks/matchDecklist';
import { parseDecklist } from '@/features/decks/parseDecklist';
import { normalizeText } from '@/utils/normalize';

import seedJson from './fixtures/demo.seed.json';
import { createTestDb } from './helpers/nodeDb';

async function setup() {
  const db = createTestDb();
  await runMigrations(db);
  await seedCatalog(db, seedJson);
  return db;
}

const LIST = `Legend:
1 Veyra, the Shardcaller

Main Deck (40)
3 Ember Vanguard
2x Cinderborn Warlord
Tidewhisper Sage x2
1 Ironhide Brawler AWK-045
1 Decree of Silense
1 Totally Unknown Card

Runes: 12
12 Fury Rune

Sideboard
1 Ember Vanguard
// a comment
`;

describe('parseDecklist', () => {
  it('reads quantities, sections and printings', () => {
    const lines = parseDecklist(LIST);
    expect(lines.map((l) => [l.section, l.quantity, l.name])).toEqual([
      ['legend', 1, 'Veyra, the Shardcaller'],
      ['main', 3, 'Ember Vanguard'],
      ['main', 2, 'Cinderborn Warlord'],
      ['main', 2, 'Tidewhisper Sage'],
      ['main', 1, 'Ironhide Brawler'],
      ['main', 1, 'Decree of Silense'],
      ['main', 1, 'Totally Unknown Card'],
      ['rune', 12, 'Fury Rune'],
      ['sideboard', 1, 'Ember Vanguard'],
    ]);
    expect(lines[4]).toMatchObject({ setCode: 'AWK', collectorNumber: '045' });
  });

  it.each([
    ['4 Rift Saboteur (SHF) 18', { quantity: 4, name: 'Rift Saboteur', setCode: 'SHF', collectorNumber: '18' }],
    ['2 Shattered Spire [SHF-050]', { quantity: 2, name: 'Shattered Spire', setCode: 'SHF', collectorNumber: '050' }],
    ['3 × Ember Vanguard', { quantity: 3, name: 'Ember Vanguard', setCode: null }],
    ['SHF-033', { quantity: 1, name: '', setCode: 'SHF', collectorNumber: '033' }],
    ['2 OGN-012/298', { quantity: 2, name: '', setCode: 'OGN', collectorNumber: '012' }],
    ['1 Gauntlet of the Unbroken', { quantity: 1, name: 'Gauntlet of the Unbroken' }],
  ])('parses %p', (text, expected) => {
    expect(parseDecklist(text)[0]).toMatchObject(expected);
  });

  it('ignores blank lines, comments, zero quantities and noise', () => {
    expect(parseDecklist('\n# Deck by someone\n0 Ember Vanguard\n---\n12345\n')).toEqual([]);
  });

  it('accepts Spanish section headers', () => {
    expect(parseDecklist('Leyenda\n1 Veyra, the Shardcaller\nRunas (12)\n12 Fury Rune').map((l) => l.section)).toEqual([
      'legend',
      'rune',
    ]);
  });
});

describe('matchDecklist', () => {
  it('resolves names, codes and typos, merging repeats', async () => {
    const db = await setup();
    const matcher = createDeckMatcher(await getMatchIndex(db));
    const resolved = resolveDecklist(parseDecklist(LIST + '1 Ember Vanguard\n'), matcher);
    const ids = resolved.map((r) => r.cardId);
    expect(ids).toEqual([
      'SHF-003',
      'AWK-001',
      'AWK-007', // the regular printing, not the alternate art SHF-100a
      'AWK-014',
      'AWK-045',
      'SHF-033', // 'Silense' typo
      null,
      'AWK-099',
      'AWK-001', // sideboard: 1 + the repeat at the end
    ]);
    expect(resolved[6].rawName).toBe('Totally Unknown Card');
    expect(resolved[8].quantity).toBe(2);
    db.close();
  });

  it('trusts the name when the code points to another card', async () => {
    const db = await setup();
    const matcher = createDeckMatcher(await getMatchIndex(db));
    expect(matcher.resolve({ name: 'Rift Saboteur', setCode: 'AWK', collectorNumber: '001' })).toBe('SHF-018');
    expect(matcher.resolve({ name: 'Cinderborn Warlord', setCode: 'SHF', collectorNumber: '100a' })).toBe('SHF-100a');
    expect(matcher.resolve({ name: '', setCode: 'shf', collectorNumber: '33' })).toBe('SHF-033');
    db.close();
  });

  it('orders collector numbers numerically without locale collation', () => {
    const sorted = ['010', 'sp1', '9', '010a', 'r01', '2', '229*'].sort(compareCollectorNumbers);
    expect(sorted).toEqual(['2', '9', '010', '010a', '229*', 'r01', 'sp1']);
  });

  it('formats a list that parses back to the same lines', () => {
    const text = formatDecklist([
      { section: 'legend', quantity: 1, name: 'Veyra, the Shardcaller' },
      { section: 'main', quantity: 3, name: 'Ember Vanguard' },
      { section: 'rune', quantity: 12, name: 'Fury Rune' },
    ]);
    expect(parseDecklist(text).map((l) => [l.section, l.quantity, l.name])).toEqual([
      ['legend', 1, 'Veyra, the Shardcaller'],
      ['main', 3, 'Ember Vanguard'],
      ['rune', 12, 'Fury Rune'],
    ]);
  });
});

describe('decks.repo and progress', () => {
  async function deckWithCollection() {
    const db = await setup();
    const matcher = createDeckMatcher(await getMatchIndex(db));
    const lines = resolveDecklist(parseDecklist(LIST), matcher);
    const id = await createDeck(db, '  Fury aggro  ', lines);
    // 2 regular + 1 alternate-art Cinderborn Warlord, 3 Ember Vanguard (deck wants 3 + 1 in the sideboard).
    await addToCollection(db, { cardId: 'AWK-007', quantity: 2, condition: 'NM', isFoil: false });
    await addToCollection(db, { cardId: 'SHF-100a', quantity: 1, condition: 'NM', isFoil: true });
    await addToCollection(db, { cardId: 'AWK-001', quantity: 3, condition: 'LP', isFoil: false });
    return { db, id };
  }

  it('stores the deck and lists it with owned counts', async () => {
    const { db, id } = await deckWithCollection();
    const [deck] = await listDecks(db);
    expect(deck).toMatchObject({ id, name: 'Fury aggro', totalCards: 24, unresolvedLines: 1, coverCardId: 'SHF-003' });
    // Ember Vanguard 3 of 4 (main + sideboard), Cinderborn Warlord 2 of 2 (3 owned).
    expect(deck.ownedCards).toBe(5);
    db.close();
  });

  it('computes owned and missing per line, filling the main deck first', async () => {
    const { db, id } = await deckWithCollection();
    const loaded = await getDeck(db, id);
    expect(loaded?.entries).toHaveLength(9);
    const names = loaded!.entries.flatMap((e) => (e.card ? [normalizeText(e.card.name)] : []));
    const owned = await getOwnedPrintingsByName(db, names);
    expect(owned.get('cinderborn warlord')).toEqual([
      { cardId: 'AWK-007', setCode: 'AWK', collectorNumber: '007', isFoil: false, quantity: 2 },
      { cardId: 'SHF-100a', setCode: 'SHF', collectorNumber: '100a', isFoil: true, quantity: 1 },
    ]);

    const progress = computeDeckProgress(loaded!.entries, owned);
    const byId = (id: string, section: string) =>
      progress.lines.find((l) => l.entry.card?.id === id && l.entry.section === section);
    expect(byId('AWK-001', 'main')).toMatchObject({ owned: 3, missing: 0 });
    expect(byId('AWK-001', 'sideboard')).toMatchObject({ owned: 0, missing: 1 });
    expect(byId('AWK-007', 'main')).toMatchObject({ owned: 2, missing: 0 });
    expect(progress).toMatchObject({ totalCards: 24, ownedCards: 5, missingCards: 19 });
    expect(progress.unresolved.map((e) => e.rawName)).toEqual(['Totally Unknown Card']);
    expect(missingCardsList(progress).split('\n')).toEqual(
      expect.arrayContaining(['1 Ember Vanguard', '12 Fury Rune', '1 Totally Unknown Card']),
    );
    db.close();
  });

  it('updates and deletes decks', async () => {
    const { db, id } = await deckWithCollection();
    await updateDeck(db, id, 'Renamed', [
      { section: 'main', quantity: 2, rawName: 'Rift Saboteur', cardId: 'SHF-018' },
    ]);
    const loaded = await getDeck(db, id);
    expect(loaded?.deck.name).toBe('Renamed');
    expect(loaded?.entries.map((e) => [e.quantity, e.card?.id])).toEqual([[2, 'SHF-018']]);
    await expect(createDeck(db, '   ', [])).rejects.toThrow();
    await deleteDeck(db, id);
    expect(await getDeck(db, id)).toBeNull();
    expect(await listDecks(db)).toEqual([]);
    db.close();
  });
});
