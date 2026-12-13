/** @jest-environment node */
import { runMigrations } from '@/db/migrate';
import { readBackupData, restoreBackup } from '@/db/repositories/backup.repo';
import { addToCollection, getCollectionSummary, listCollection } from '@/db/repositories/collection.repo';
import { createDeck, getDeck, listDecks } from '@/db/repositories/decks.repo';
import { seedCatalog } from '@/db/seed/seed';
import {
  BackupError,
  backupFileName,
  describeBackup,
  parseBackup,
  serializeBackup,
} from '@/features/backup/backupFormat';
import { collectionTextFileName, collectionToText } from '@/features/backup/collectionText';
import type { BackupData } from '@/types/backup';

import seedJson from './fixtures/demo.seed.json';
import { createTestDb } from './helpers/nodeDb';

async function freshDb() {
  const db = createTestDb();
  await runMigrations(db);
  await seedCatalog(db, seedJson);
  return db;
}

async function fillDb() {
  const db = await freshDb();
  await addToCollection(db, { cardId: 'AWK-001', quantity: 3, condition: 'NM', isFoil: false });
  await addToCollection(db, { cardId: 'AWK-001', quantity: 1, condition: 'LP', isFoil: true, language: 'ES' });
  await addToCollection(db, { cardId: 'SHF-018', quantity: 2, condition: 'NM', isFoil: false });
  await createDeck(db, 'Ember rush', [
    { section: 'legend', quantity: 1, rawName: 'Ember Vanguard', cardId: 'AWK-001' },
    { section: 'main', quantity: 3, rawName: 'Rift Saboteur', cardId: 'SHF-018' },
    { section: 'main', quantity: 2, rawName: 'Some Typo Card', cardId: null },
  ]);
  await createDeck(db, 'Empty idea', []);
  return db;
}

describe('backup round trip', () => {
  it('exports the collection and decks and restores them into another database', async () => {
    const source = await fillDb();
    const text = serializeBackup(await readBackupData(source), new Date('2026-12-09T10:00:00Z'));
    const target = await freshDb();
    // Something already there is replaced, not merged.
    await addToCollection(target, { cardId: 'AWK-007', quantity: 5, condition: 'NM', isFoil: false });
    await createDeck(target, 'Old deck', []);

    const summary = await restoreBackup(target, parseBackup(text));
    expect(summary).toEqual({ items: 3, copies: 6, skippedItems: 0, decks: 2 });

    const strip = (rows: Awaited<ReturnType<typeof listCollection>>) =>
      rows.map((r) => [r.card.id, r.quantity, r.condition, r.isFoil, r.language, r.addedAt]).sort();
    expect(strip(await listCollection(target))).toEqual(strip(await listCollection(source)));
    expect(await getCollectionSummary(target)).toEqual(await getCollectionSummary(source));

    const decks = await listDecks(target);
    expect(decks.map((d) => d.name).sort()).toEqual(['Ember rush', 'Empty idea']);
    const ember = await getDeck(target, decks.find((d) => d.name === 'Ember rush')!.id);
    expect(ember?.entries.map((e) => [e.section, e.quantity, e.rawName, e.card?.id ?? null])).toEqual([
      ['legend', 1, 'Ember Vanguard', 'AWK-001'],
      ['main', 3, 'Rift Saboteur', 'SHF-018'],
      ['main', 2, 'Some Typo Card', null],
    ]);
    source.close();
    target.close();
  });

  it('skips collection cards missing from the catalog and unlinks them in decks', async () => {
    const db = await freshDb();
    const data: BackupData = {
      collection: [
        {
          cardId: 'AWK-001',
          name: '',
          quantity: 2,
          condition: 'NM',
          foil: false,
          language: 'EN',
          addedAt: null,
          updatedAt: null,
        },
        {
          cardId: 'XYZ-999',
          name: 'Future card',
          quantity: 4,
          condition: 'NM',
          foil: false,
          language: 'EN',
          addedAt: null,
          updatedAt: null,
        },
        // Same key twice adds up.
        {
          cardId: 'AWK-001',
          name: '',
          quantity: 1,
          condition: 'NM',
          foil: false,
          language: 'EN',
          addedAt: null,
          updatedAt: null,
        },
      ],
      decks: [
        {
          name: 'Future',
          createdAt: null,
          updatedAt: null,
          cards: [{ section: 'main', quantity: 1, name: 'Future card', cardId: 'XYZ-999' }],
        },
      ],
    };
    expect(await restoreBackup(db, data)).toEqual({ items: 1, copies: 3, skippedItems: 1, decks: 1 });
    const [deck] = await listDecks(db);
    const detail = await getDeck(db, deck.id);
    expect(detail?.entries.map((e) => [e.rawName, e.card])).toEqual([['Future card', null]]);
    db.close();
  });

  it('leaves everything as it was when the restore fails halfway', async () => {
    const db = await fillDb();
    const before = await readBackupData(db);
    const bad = {
      collection: [
        {
          cardId: 'AWK-001',
          name: '',
          quantity: 1,
          condition: 'XX',
          foil: false,
          language: 'EN',
          addedAt: null,
          updatedAt: null,
        },
      ],
      decks: [],
    } as unknown as BackupData; // bypasses parseBackup: the CHECK constraint fails
    await expect(restoreBackup(db, bad)).rejects.toThrow();
    expect(await readBackupData(db)).toEqual(before);
    db.close();
  });
});

describe('parseBackup', () => {
  const valid = {
    app: 'RiftScan',
    format: 1,
    exportedAt: '2026-12-09T10:00:00.000Z',
    collection: [
      {
        cardId: 'AWK-001',
        name: 'Ember Vanguard',
        quantity: 2,
        condition: 'LP',
        foil: true,
        language: 'ES',
        addedAt: '2026-01-02 03:04:05',
        updatedAt: 'yesterday',
      },
    ],
    decks: [{ name: ' Deck ', cards: [{ quantity: 1, name: 'Ember Vanguard', cardId: null }] }],
  };

  it('reads a valid file and fills in defaults', () => {
    const data = parseBackup(JSON.stringify(valid));
    expect(data.collection[0]).toEqual({
      cardId: 'AWK-001',
      name: 'Ember Vanguard',
      quantity: 2,
      condition: 'LP',
      foil: true,
      language: 'ES',
      addedAt: '2026-01-02 03:04:05',
      updatedAt: null, // not a SQLite datetime
    });
    expect(data.decks[0]).toEqual({
      name: 'Deck',
      createdAt: null,
      updatedAt: null,
      cards: [{ section: 'main', quantity: 1, name: 'Ember Vanguard', cardId: null }],
    });
    expect(describeBackup(data)).toEqual({ copies: 2, decks: 1 });
  });

  it.each([
    ['not JSON', '{oops'],
    ['another app', JSON.stringify({ ...valid, app: 'Other' })],
    ['no collection', JSON.stringify({ ...valid, collection: undefined })],
    ['bad quantity', JSON.stringify({ ...valid, collection: [{ ...valid.collection[0], quantity: 0 }] })],
    ['bad condition', JSON.stringify({ ...valid, collection: [{ ...valid.collection[0], condition: 'Mint' }] })],
    [
      'bad section',
      JSON.stringify({ ...valid, decks: [{ name: 'D', cards: [{ section: 'x', quantity: 1, name: 'A' }] }] }),
    ],
    ['empty deck name', JSON.stringify({ ...valid, decks: [{ name: '  ', cards: [] }] })],
  ])('rejects %s', (_, text) => {
    expect(() => parseBackup(text)).toThrow(expect.objectContaining({ code: 'invalid' }));
  });

  it('asks for an update when the format is newer', () => {
    let error: unknown;
    try {
      parseBackup(JSON.stringify({ ...valid, format: 2 }));
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(BackupError);
    expect((error as BackupError).code).toBe('newer');
  });

  it('names the file after the local date', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 30))).toBe('riftscan-backup-2026-01-05.json');
  });
});

describe('collection as text', () => {
  it('lists each card name once with its number of copies, as two CSV columns', async () => {
    const db = await fillDb();
    const entries = await listCollection(db, { sort: 'name' });
    expect(collectionToText(entries)).toBe('Quantity,Name\n4,Ember Vanguard\n2,Rift Saboteur\n');
    expect(collectionToText([])).toBe('Quantity,Name\n');

    // Champions as card sites write them, Plated Legends with their card, commas and quotes escaped.
    const named = (name: string, quantity: number) => ({ ...entries[0], quantity, card: { ...entries[0].card, name } });
    expect(
      collectionToText([
        named('Akali - Rogue Assassin', 1),
        named('Akali - Rogue Assassin (Foil Plated Legend)', 2),
        named('The "Best" Card', 1),
      ]),
    ).toBe('Quantity,Name\n3,"Akali, Rogue Assassin"\n1,"The ""Best"" Card"\n');
    expect(collectionTextFileName(new Date(2026, 11, 13, 21, 30))).toBe('riftscan-collection-2026-12-13.txt');
    db.close();
  });
});
