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
import seedJson from '@/db/seed/cards.seed.json';
import { parseSeedFile, seedCatalog } from '@/db/seed/seed';
import { makeCardId, normalizeText, padCollectorNumber } from '@/utils/normalize';

import { createTestDb } from './helpers/nodeDb';

async function setup() {
  const db = createTestDb();
  await runMigrations(db);
  await seedCatalog(db);
  return db;
}

describe('normalize', () => {
  it('quita tildes, signos y mayúsculas', () => {
    expect(normalizeText('  Veyra, the Shardcaller! ')).toBe('veyra the shardcaller');
    expect(normalizeText('Ángel Ñandú')).toBe('angel nandu');
  });
  it('rellena números de coleccionista', () => {
    expect(padCollectorNumber('7')).toBe('007');
    expect(padCollectorNumber('100A')).toBe('100a');
    expect(makeCardId('awk', '7')).toBe('AWK-007');
  });
});

describe('migraciones', () => {
  it('llegan a la última versión y son idempotentes', async () => {
    const db = createTestDb();
    expect(await runMigrations(db)).toBe(MIGRATIONS.length);
    expect(await runMigrations(db)).toBe(MIGRATIONS.length);
    db.close();
  });
});

describe('seed', () => {
  it('carga el catálogo de prueba una sola vez', async () => {
    const db = createTestDb();
    await runMigrations(db);
    expect(await seedCatalog(db)).toBe(true);
    expect(await seedCatalog(db)).toBe(false);
    const index = await getMatchIndex(db);
    expect(index).toHaveLength(seedJson.cards.length);
    expect(index.length).toBeGreaterThanOrEqual(10);
    expect(await listSets(db)).toHaveLength(seedJson.sets.length);
    db.close();
  });

  it('rechaza enums inválidos', () => {
    const bad = { ...seedJson, cards: [{ ...seedJson.cards[0], rarity: 'Mythic' }] };
    expect(() => parseSeedFile(bad)).toThrow(/rareza/);
  });
});

describe('cards.repo', () => {
  it('busca por código OCR y por nombre', async () => {
    const db = await setup();
    const card = await getCardByCode(db, 'awk', '7');
    expect(card?.name).toBe('Cinderborn Warlord');
    expect(card?.rarity).toBe('Epic');
    expect(await getCardById(db, 'NOPE-001')).toBeNull();

    const results = await searchCardsByName(db, 'cinderborn');
    expect(results.map((c) => c.id)).toEqual(expect.arrayContaining(['AWK-007', 'SHF-100a']));
    expect(await searchCardsByName(db, '%')).toEqual([]);

    // getCardsByIds conserva el orden pedido y omite los que no existen
    const many = await getCardsByIds(db, ['SHF-033', 'NOPE-001', 'AWK-001']);
    expect(many.map((c) => c.id)).toEqual(['SHF-033', 'AWK-001']);
    expect(await getCardsByIds(db, [])).toEqual([]);
    db.close();
  });
});

describe('collection.repo', () => {
  it('suma cantidades en el upsert y calcula el valor con precio foil', async () => {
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
    db.close();
  });

  it('filtra por set, rareza, dominio y texto', async () => {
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

  it('setQuantity a 0 elimina y valida la entrada', async () => {
    const db = await setup();
    const id = await addToCollection(db, { cardId: 'AWK-045', quantity: 1, condition: 'NM', isFoil: false });
    await setQuantity(db, id, 0);
    expect(await getOwnedCount(db, 'AWK-045')).toBe(0);
    await expect(addToCollection(db, { cardId: 'AWK-045', quantity: 0, condition: 'NM', isFoil: false })).rejects.toThrow();
    await expect(
      addToCollection(db, { cardId: 'NOPE-001', quantity: 1, condition: 'NM', isFoil: false }),
    ).rejects.toThrow(/FOREIGN KEY/);
    db.close();
  });
});

describe('scans.repo', () => {
  it('registra escaneos acotando la confianza', async () => {
    const db = await setup();
    await recordScan(db, { cardId: 'AWK-001', method: 'ocr_code', confidence: 1.4, rawText: 'AWK-001/120' });
    const row = await db.getFirstAsync<{ confidence: number }>('SELECT confidence FROM scan_history', []);
    expect(row?.confidence).toBe(1);
    db.close();
  });
});
