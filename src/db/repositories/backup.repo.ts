import type { BackupCollectionItem, BackupData, BackupDeck, BackupDeckLine } from '@/types/backup';
import type { CardCondition, DeckSection } from '@/types/domain';

import type { Db } from '../types';

export interface RestoreSummary {
  /** Collection rows restored and the copies they add up to. */
  items: number;
  copies: number;
  /** Collection rows skipped because their card isn't in this catalog. */
  skippedItems: number;
  decks: number;
}

/** Collection and decks, ready to serialize. */
export async function readBackupData(db: Db): Promise<BackupData> {
  const items = await db.getAllAsync<{
    card_id: string;
    name: string;
    quantity: number;
    condition: string;
    is_foil: number;
    language: string;
    added_at: string;
    updated_at: string;
  }>(
    `SELECT ci.card_id, c.name, ci.quantity, ci.condition, ci.is_foil, ci.language, ci.added_at, ci.updated_at
     FROM collection_items ci JOIN cards c ON c.id = ci.card_id
     ORDER BY ci.id`,
    [],
  );
  const collection: BackupCollectionItem[] = items.map((r) => ({
    cardId: r.card_id,
    name: r.name,
    quantity: r.quantity,
    condition: r.condition as CardCondition,
    foil: r.is_foil === 1,
    language: r.language,
    addedAt: r.added_at,
    updatedAt: r.updated_at,
  }));

  const deckRows = await db.getAllAsync<{ id: number; name: string; created_at: string; updated_at: string }>(
    'SELECT id, name, created_at, updated_at FROM decks ORDER BY id',
    [],
  );
  const lineRows = await db.getAllAsync<{
    deck_id: number;
    section: string;
    quantity: number;
    raw_name: string;
    card_id: string | null;
  }>('SELECT deck_id, section, quantity, raw_name, card_id FROM deck_cards ORDER BY deck_id, position', []);
  const linesByDeck = new Map<number, BackupDeckLine[]>();
  for (const r of lineRows) {
    const lines = linesByDeck.get(r.deck_id) ?? [];
    lines.push({ section: r.section as DeckSection, quantity: r.quantity, name: r.raw_name, cardId: r.card_id });
    linesByDeck.set(r.deck_id, lines);
  }
  const decks: BackupDeck[] = deckRows.map((d) => ({
    name: d.name,
    createdAt: d.created_at,
    updatedAt: d.updated_at,
    cards: linesByDeck.get(d.id) ?? [],
  }));

  return { collection, decks };
}

/**
 * Replaces the whole collection and every deck with the backup's (one transaction: all or nothing).
 * Cards missing from this catalog are skipped in the collection and left unrecognized in decks.
 */
export async function restoreBackup(db: Db, data: BackupData): Promise<RestoreSummary> {
  const known = new Set(
    (await db.getAllAsync<{ id: string }>('SELECT id FROM cards', [])).map((r) => r.id),
  );
  const summary: RestoreSummary = { items: 0, copies: 0, skippedItems: 0, decks: 0 };

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM collection_items', []);
    await db.runAsync('DELETE FROM deck_cards', []);
    await db.runAsync('DELETE FROM decks', []);

    for (const item of data.collection) {
      if (!known.has(item.cardId)) {
        summary.skippedItems++;
        continue;
      }
      // Duplicate keys in the file add up, as when adding the same card twice.
      const res = await db.runAsync(
        `INSERT INTO collection_items (card_id, quantity, condition, is_foil, language, added_at, updated_at)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, datetime('now')), COALESCE(?, datetime('now')))
         ON CONFLICT(card_id, condition, is_foil, language) DO UPDATE SET
           quantity = quantity + excluded.quantity`,
        [item.cardId, item.quantity, item.condition, item.foil ? 1 : 0, item.language, item.addedAt, item.updatedAt],
      );
      if (res.changes > 0) summary.copies += item.quantity;
    }
    const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM collection_items', []);
    summary.items = row?.n ?? 0;

    for (const deck of data.decks) {
      const res = await db.runAsync(
        `INSERT INTO decks (name, created_at, updated_at)
         VALUES (?, COALESCE(?, datetime('now')), COALESCE(?, datetime('now')))`,
        [deck.name, deck.createdAt, deck.updatedAt],
      );
      let position = 0;
      for (const line of deck.cards) {
        await db.runAsync(
          'INSERT INTO deck_cards (deck_id, position, section, quantity, raw_name, card_id) VALUES (?, ?, ?, ?, ?, ?)',
          [
            res.lastInsertRowId,
            position++,
            line.section,
            line.quantity,
            line.name,
            line.cardId && known.has(line.cardId) ? line.cardId : null,
          ],
        );
      }
      summary.decks++;
    }
  });

  return summary;
}
