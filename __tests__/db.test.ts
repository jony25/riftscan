/** @jest-environment node */
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import {
  getCardByCode,
  getCardById,
  getCardsByIds,
  getMatchIndex,
  listSets,
  searchCardsByName,
} from '@/db/repositories/cards.repo';
import {
  addToCollection,
  getCollectionSummary,
  getOwnedCount,
  listCollection,
  setQuantity,
} from '@/db/repositories/collection.repo';
import { recordScan } from '@/db/repositories/scans.repo';
import realSeed from '@/db/seed/cards.seed.json';
import { parseSeedFile, seedCatalog } from '@/db/seed/seed';
import type { Db } from '@/db/types';
import { makeCardId, normalizeCardName, normalizeText, padCollectorNumber } from '@/utils/normalize';

import seedJson from './fixtures/demo.seed.json';
import { createTestDb } from './helpers/nodeDb';

async function setup() {
  const db = createTestDb();
  await runMigrations(db);
  await seedCatalog(db, seedJson);
  return db;
}

describe('normalize', () => {
  it('strips accents, punctuation and case', () => {
    expect(normalizeText('  Veyra, the Shardcaller! ')).toBe('veyra the shardcaller');
    expect(normalizeText('Ángel Ñandú')).toBe('angel nandu');
    // A Plated Legend is the same card for search and decks.
    expect(normalizeCardName('Akali - Rogue Assassin (Plated Legend)')).toBe('akali rogue assassin');
    expect(normalizeCardName('Akali - Rogue Assassin (Foil Plated Legend)')).toBe('akali rogue assassin');
  });
  it('pads collector numbers', () => {
    expect(padCollectorNumber('7')).toBe('007');
    expect(padCollectorNumber('100A')).toBe('100a');
    expect(makeCardId('awk', '7')).toBe('AWK-007');
    expect(padCollectorNumber('229*')).toBe('229*');
    expect(padCollectorNumber('OGN-137')).toBe('OGN-137');
  });
});

describe('migrations', () => {
  it('reach the latest version and are idempotent', async () => {
    const db = createTestDb();
    expect(await runMigrations(db)).toBe(MIGRATIONS.length);
    expect(await runMigrations(db)).toBe(MIGRATIONS.length);
    db.close();
  });

  it('002 keeps the collection and history when rebuilding cards', async () => {
    const db = createTestDb();
    await runMigrations(db, MIGRATIONS.slice(0, 1));
    // State of an install on schema v1 (the current seed already writes v2 columns).
    await db.execAsync(`
      INSERT INTO sets (code, name, total_cards) VALUES ('AWK', 'Awakening', 120);
      INSERT INTO cards (id, set_code, collector_number, name, name_normalized, type, domain, rarity)
        VALUES ('AWK-007', 'AWK', '007', 'Cinderborn Warlord', 'cinderborn warlord', 'Unit', 'Fury', 'Epic');
    `);
    await addToCollection(db, { cardId: 'AWK-007', quantity: 3, condition: 'LP', isFoil: true });
    await recordScan(db, { cardId: 'AWK-007', method: 'ocr_code', confidence: 0.95, rawText: 'AWK 007/120' });

    expect(await runMigrations(db)).toBe(MIGRATIONS.length);
    expect(await getOwnedCount(db, 'AWK-007')).toBe(3);
    expect((await getCardById(db, 'AWK-007'))?.domainSecondary).toBeNull();
    const scans = await db.getAllAsync<{ card_id: string }>('SELECT card_id FROM scan_history', []);
    expect(scans).toEqual([{ card_id: 'AWK-007' }]);
    // FKs still point to the rebuilt table.
    await db.runAsync('DELETE FROM cards WHERE id = ?', ['AWK-007']);
    expect(await getOwnedCount(db, 'AWK-007')).toBe(0);
    expect(await db.getAllAsync('SELECT card_id FROM scan_history', [])).toEqual([{ card_id: null }]);
    const fk = await db.getAllAsync('PRAGMA foreign_key_check', []);
    expect(fk).toEqual([]);
    db.close();
  });
});

describe('real catalog (Riftcodex)', () => {
  let db: Db & { close(): void };
  beforeAll(async () => {
    db = createTestDb();
    await runMigrations(db);
    await seedCatalog(db);
  });
  afterAll(() => db.close());

  it('validates and loads fully, with unique ids', async () => {
    const seed = parseSeedFile(realSeed);
    expect(seed.cards.length).toBeGreaterThan(1000);
    expect(await getMatchIndex(db)).toHaveLength(seed.cards.length);
  });

  it('includes promos, dual-domain and signed cards', async () => {
    const promo = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM cards WHERE rarity = 'Promo'", []);
    expect(promo?.n).toBeGreaterThan(0);
    const legend = await getCardById(db, 'UNL-229*');
    expect(legend?.name).toBe('Vi - Piltover Enforcer');
    expect(legend?.domain).toBe('Fury');
    expect(legend?.domainSecondary).toBe('Order');
    // Radiance comes from the official gallery: legends named after their champion, priced on TCGplayer.
    const radiance = await getCardById(db, 'RAD-175');
    expect(radiance?.name).toBe("Evelynn - Agony's Embrace");
    expect(radiance?.tcgplayerId).not.toBeNull();
  });

  it('types every card as printed (the gallery mislabels some Radiance cards)', async () => {
    expect((await getCardById(db, 'RAD-012'))?.type).toBe('Gear'); // the gallery says Unit
    expect((await getCardById(db, 'RAD-025'))?.type).toBe('Spell'); // the gallery says Unit
    expect((await getCardById(db, 'RAD-016'))?.type).toBe('Unit'); // the gallery says Spell
    const unitsWithoutMight = await db.getFirstAsync<{ n: number }>(
      "SELECT COUNT(*) AS n FROM cards WHERE type = 'Unit' AND might IS NULL",
      [],
    );
    expect(unitsWithoutMight?.n).toBe(0);
  });

  it('has the printings only TCGplayer lists, and every printed card has a TCGplayer id', async () => {
    expect((await getCardById(db, 'VEN-r05a'))?.name).toBe('Chaos Rune'); // alternate rune
    expect((await getCardById(db, 'SFD-r06a'))?.name).toBe('Order Rune');
    expect((await getCardById(db, 'VEN-197*'))?.name).toBe('Kennen - Heart of the Tempest'); // signed legend
    expect((await getCardById(db, 'VEN-155'))?.name).toBe('Kennen - Heart of the Tempest'); // was 'Yordle, Kennen - …'
    expect((await getCardById(db, 'VEN-194'))?.name).toBe('Jayce - Defender of Tomorrow'); // was missing 'Jayce'
    // TCGplayer numbers Jarvan IV's signed card 179*, Aphelios's: it is its overnumbered 176 signed.
    expect((await getCardById(db, 'RAD-176*'))?.name).toBe('Jarvan IV - Exemplar of Demacia');
    // Organized-play metal legends: Prize Wall = Plated Legend, Best Of = Foil Plated Legend.
    expect((await getCardById(db, 'OPP-VEN-139-mpw'))?.name).toBe('Akali - Rogue Assassin (Plated Legend)');
    expect((await getCardById(db, 'OPP-VEN-139-mbo'))?.name).toBe('Akali - Rogue Assassin (Foil Plated Legend)');
    expect((await getCardById(db, 'OPP-UNL-197'))?.name).toBe('Diana - Scorn of the Moon (Plated Legend)');
    expect((await getCardById(db, 'RAD-179*'))?.name).toBe('Aphelios - Exalted');
    expect((await getCardById(db, 'OGN-271'))?.name).toBe('Recruit // Buff'); // was 'Recruit (271) // Buff'
    // Gift of the Rift bundle runes, in their own TCGplayer group but printed 'RAD • R01c • P'.
    expect(await getCardById(db, 'RAD-r01c')).toMatchObject({ name: 'Fury Rune', rarity: 'Promo' });
    // A prize-wall metal: Promo like the rest of OPP, with the art of the printing it reprints.
    const metal = await getCardById(db, 'OPP-VEN-139-mpw');
    expect(metal).toMatchObject({ name: 'Akali - Rogue Assassin (Plated Legend)', rarity: 'Promo' });
    expect(metal?.imageUrl).toBe((await getCardById(db, 'VEN-139'))?.imageUrl);
    const withoutId = await db.getAllAsync<{ id: string }>(
      "SELECT id FROM cards WHERE tcgplayer_id IS NULL AND set_code NOT IN ('OPP', 'PR', 'JDG') AND collector_number NOT LIKE 't%'",
      [],
    );
    expect(withoutId).toEqual([]);
  });

  it('the domain filter includes the secondary domain', async () => {
    await addToCollection(db, { cardId: 'UNL-229*', quantity: 1, condition: 'NM', isFoil: false });
    expect((await listCollection(db, { domain: 'Order' })).map((e) => e.cardId)).toEqual(['UNL-229*']);
    expect((await listCollection(db, { domain: 'Fury' })).map((e) => e.cardId)).toEqual(['UNL-229*']);
    expect(await listCollection(db, { domain: 'Calm' })).toEqual([]);
  });
});

describe('seed', () => {
  it('loads the test catalog only once', async () => {
    const db = createTestDb();
    await runMigrations(db);
    expect(await seedCatalog(db, seedJson)).toBe(true);
    expect(await seedCatalog(db, seedJson)).toBe(false);
    const index = await getMatchIndex(db);
    expect(index).toHaveLength(seedJson.cards.length);
    expect(index.length).toBeGreaterThanOrEqual(10);
    expect(await listSets(db)).toHaveLength(seedJson.sets.length);
    db.close();
  });

  it('rejects invalid enums', () => {
    const bad = { ...seedJson, cards: [{ ...seedJson.cards[0], rarity: 'Mythic' }] };
    expect(() => parseSeedFile(bad)).toThrow(/rarity/);
  });
});

describe('cards.repo', () => {
  it('finds by OCR code and by name', async () => {
    const db = await setup();
    const card = await getCardByCode(db, 'awk', '7');
    expect(card?.name).toBe('Cinderborn Warlord');
    expect(card?.rarity).toBe('Epic');
    expect(await getCardById(db, 'NOPE-001')).toBeNull();

    const results = await searchCardsByName(db, 'cinderborn');
    expect(results.map((c) => c.id)).toEqual(expect.arrayContaining(['AWK-007', 'SHF-100a']));
    expect(await searchCardsByName(db, '%')).toEqual([]);
    // words in any order and search by code
    expect((await searchCardsByName(db, 'warlord cinder')).map((c) => c.id)).toContain('AWK-007');
    expect((await searchCardsByName(db, 'awk 7')).map((c) => c.id)).toEqual(['AWK-007']);
    expect((await searchCardsByName(db, 'AWK-007')).map((c) => c.id)).toEqual(['AWK-007']);

    // getCardsByIds keeps the requested order and skips missing ids
    const many = await getCardsByIds(db, ['SHF-033', 'NOPE-001', 'AWK-001']);
    expect(many.map((c) => c.id)).toEqual(['SHF-033', 'AWK-001']);
    expect(await getCardsByIds(db, [])).toEqual([]);
    db.close();
  });
});

describe('collection.repo', () => {
  it('adds quantities on upsert and values foils at the foil price', async () => {
    const db = await setup();
    const a = await addToCollection(db, { cardId: 'AWK-001', quantity: 2, condition: 'NM', isFoil: false });
    const b = await addToCollection(db, { cardId: 'AWK-001', quantity: 1, condition: 'NM', isFoil: false });
    expect(b).toBe(a);
    await addToCollection(db, { cardId: 'AWK-007', quantity: 1, condition: 'LP', isFoil: true });

    expect(await getOwnedCount(db, 'AWK-001')).toBe(3);
    const summary = await getCollectionSummary(db);
    // 3 × 15 (normal) + 1 × 5400 (foil)
    expect(summary).toEqual({ totalCards: 4, uniqueCards: 2, totalValueCents: 3 * 15 + 5400 });

    const byValue = await listCollection(db, { sort: 'value' });
    expect(byValue[0].card.id).toBe('AWK-007');
    expect(byValue[0].isFoil).toBe(true);
    expect(byValue[0].unitPriceCents).toBe(5400);

    // By the price of one copy, not the row's total.
    await addToCollection(db, { cardId: 'AWK-001', quantity: 500, condition: 'NM', isFoil: false });
    const many = await listCollection(db, { sort: 'value' });
    expect(many.map((e) => e.card.id)).toEqual(['AWK-007', 'AWK-001']);
    db.close();
  });

  it('filters by set, rarity, domain and text', async () => {
    const db = await setup();
    await addToCollection(db, { cardId: 'AWK-001', quantity: 1, condition: 'NM', isFoil: false });
    await addToCollection(db, { cardId: 'SHF-027', quantity: 1, condition: 'NM', isFoil: false });
    await addToCollection(db, { cardId: 'SHF-033', quantity: 1, condition: 'NM', isFoil: false });

    expect((await listCollection(db, { setCode: 'SHF' })).length).toBe(2);
    expect((await listCollection(db, { setCode: 'SHF', rarity: 'Rare' })).map((e) => e.cardId)).toEqual(['SHF-033']);
    expect((await listCollection(db, { domain: 'Fury' })).map((e) => e.cardId)).toEqual(['AWK-001']);
    expect((await listCollection(db, { query: 'sentinel' })).map((e) => e.cardId)).toEqual(['SHF-027']);
    expect((await getCollectionSummary(db, { setCode: 'AWK' })).totalCards).toBe(1);
    expect((await listCollection(db, { cardId: 'SHF-027' })).map((e) => e.cardId)).toEqual(['SHF-027']);
    db.close();
  });

  it('setQuantity to 0 deletes and validates input', async () => {
    const db = await setup();
    const id = await addToCollection(db, { cardId: 'AWK-045', quantity: 1, condition: 'NM', isFoil: false });
    await setQuantity(db, id, 0);
    expect(await getOwnedCount(db, 'AWK-045')).toBe(0);
    await expect(
      addToCollection(db, { cardId: 'AWK-045', quantity: 0, condition: 'NM', isFoil: false }),
    ).rejects.toThrow();
    await expect(
      addToCollection(db, { cardId: 'NOPE-001', quantity: 1, condition: 'NM', isFoil: false }),
    ).rejects.toThrow(/FOREIGN KEY/);
    db.close();
  });
});

describe('scans.repo', () => {
  it('records scans clamping the confidence', async () => {
    const db = await setup();
    await recordScan(db, { cardId: 'AWK-001', method: 'ocr_code', confidence: 1.4, rawText: 'AWK-001/120' });
    const row = await db.getFirstAsync<{ confidence: number }>('SELECT confidence FROM scan_history', []);
    expect(row?.confidence).toBe(1);
    db.close();
  });
});
