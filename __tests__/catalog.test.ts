/** @jest-environment node */
import { runMigrations } from '@/db/migrate';
import { browseCatalog, countCatalog } from '@/db/repositories/catalog.repo';
import { addToCollection, getOwnedCounts, getRecentlyAdded } from '@/db/repositories/collection.repo';
import { seedCatalog } from '@/db/seed/seed';

import seedJson from './fixtures/demo.seed.json';
import { createTestDb } from './helpers/nodeDb';

async function setup() {
  const db = createTestDb();
  await runMigrations(db);
  await seedCatalog(db, seedJson);
  return db;
}

const ids = (cards: { id: string }[]) => cards.map((c) => c.id);

describe('catalog browsing', () => {
  it('lists every card, newest set first and by collector number', async () => {
    const db = await setup();
    const all = await browseCatalog(db, {}, 100);
    expect(all).toHaveLength(14);
    // SHF (2026-06) before AWK (2026-01); '100a' after '050'.
    expect(ids(all).slice(0, 6)).toEqual(['SHF-003', 'SHF-018', 'SHF-027', 'SHF-033', 'SHF-050', 'SHF-100a']);
    expect(all[6].id).toBe('AWK-001');
  });

  it('puts runes and tokens (letter-prefixed numbers) after the numbered cards of their set', async () => {
    const db = createTestDb();
    await runMigrations(db);
    const rune = seedJson.cards.find((c) => c.collectorNumber === '099');
    await seedCatalog(db, {
      ...seedJson,
      cards: [...seedJson.cards, { ...rune!, setCode: 'SHF', collectorNumber: 'r01' }],
    });
    const shf = await browseCatalog(db, { setCode: 'SHF' }, 100);
    expect(ids(shf)).toEqual(['SHF-003', 'SHF-018', 'SHF-027', 'SHF-033', 'SHF-050', 'SHF-100a', 'SHF-r01']);
  });

  it('sorts by reference price in both directions', async () => {
    const db = await setup();
    const desc = await browseCatalog(db, { sort: 'price_desc' }, 3);
    expect(ids(desc)).toEqual(['SHF-100a', 'AWK-007', 'SHF-003']);
    const asc = await browseCatalog(db, { sort: 'price_asc' }, 2);
    expect(ids(asc)).toEqual(['AWK-099', 'AWK-022']);
  });

  it('puts cards without a price last whatever the direction', async () => {
    const db = await setup();
    await db.runAsync('UPDATE cards SET price_normal_cents = NULL, price_foil_cents = NULL WHERE id = ?', ['AWK-099']);
    const asc = await browseCatalog(db, { sort: 'price_asc' }, 100);
    const desc = await browseCatalog(db, { sort: 'price_desc' }, 100);
    expect(asc.at(-1)?.id).toBe('AWK-099');
    expect(desc.at(-1)?.id).toBe('AWK-099');
  });

  it('filters by set, rarity, domain and type', async () => {
    const db = await setup();
    expect(ids(await browseCatalog(db, { setCode: 'SHF', rarity: 'Rare', sort: 'name' }, 100))).toEqual([
      'SHF-033',
      'SHF-003',
    ]);
    expect(ids(await browseCatalog(db, { domain: 'Fury', type: 'Unit', sort: 'name' }, 100))).toEqual([
      'SHF-100a',
      'AWK-007',
      'AWK-001',
    ]);
  });

  it('searches by name words in any order or by collector code', async () => {
    const db = await setup();
    expect(ids(await browseCatalog(db, { query: 'warlord cinder' }, 100))).toEqual(['SHF-100a', 'AWK-007']);
    expect(ids(await browseCatalog(db, { query: 'awk 7' }, 100))).toEqual(['AWK-007']);
    expect(await browseCatalog(db, { query: 'zzz' }, 100)).toEqual([]);
    // Only punctuation normalizes to nothing: no name filter.
    expect(await browseCatalog(db, { query: '%!' }, 100)).toHaveLength(14);
  });

  it('pages without repeating or skipping cards', async () => {
    const db = await setup();
    const pages = [
      ...(await browseCatalog(db, { sort: 'price_desc' }, 5, 0)),
      ...(await browseCatalog(db, { sort: 'price_desc' }, 5, 5)),
      ...(await browseCatalog(db, { sort: 'price_desc' }, 5, 10)),
    ];
    expect(new Set(ids(pages)).size).toBe(14);
  });

  it('filters and counts owned and missing cards', async () => {
    const db = await setup();
    await addToCollection(db, { cardId: 'AWK-001', quantity: 2, condition: 'NM', isFoil: false });
    await addToCollection(db, { cardId: 'AWK-001', quantity: 1, condition: 'NM', isFoil: true });
    await addToCollection(db, { cardId: 'SHF-018', quantity: 1, condition: 'LP', isFoil: false });

    expect(ids(await browseCatalog(db, { ownership: 'owned', sort: 'name' }, 100))).toEqual(['AWK-001', 'SHF-018']);
    expect(await browseCatalog(db, { ownership: 'missing' }, 100)).toHaveLength(12);
    expect(await countCatalog(db, {})).toEqual({ total: 14, owned: 2 });
    expect(await countCatalog(db, { setCode: 'AWK' })).toEqual({ total: 8, owned: 1 });
    expect(await countCatalog(db, { query: 'nothing like this' })).toEqual({ total: 0, owned: 0 });
    expect(await getOwnedCounts(db)).toEqual({ 'AWK-001': 3, 'SHF-018': 1 });
    // One entry per card, the latest first (same second: the last row inserted wins).
    expect(ids(await getRecentlyAdded(db))).toEqual(['SHF-018', 'AWK-001']);
    expect(ids(await getRecentlyAdded(db, 1))).toEqual(['SHF-018']);
  });
});
