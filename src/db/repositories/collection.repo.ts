import type { Card, CardCondition, CollectionEntry, CollectionSummary, Domain, Rarity } from '@/types/domain';
import { normalizeText } from '@/utils/normalize';

import type { Db, SqlParam } from '../types';
import { CARD_COLUMNS, mapCard, mapCollectionItem, type CardRow, type CollectionItemRow } from './mappers';

export interface AddToCollectionInput {
  cardId: string;
  quantity: number;
  condition: CardCondition;
  isFoil: boolean;
  language?: string;
}

export interface CollectionFilters {
  query?: string;
  cardId?: string;
  setCode?: string;
  rarity?: Rarity;
  domain?: Domain;
  sort?: 'recent' | 'name' | 'value';
}

/** Effective unit price: foil uses the foil price and falls back to normal. */
const UNIT_PRICE_SQL = `CASE ci.is_foil WHEN 1 THEN COALESCE(c.price_foil_cents, c.price_normal_cents)
  ELSE c.price_normal_cents END`;

/**
 * Adds copies. If the same (card, condition, foil, language) exists, adds to its quantity.
 * Returns the id of the resulting row.
 */
export async function addToCollection(db: Db, input: AddToCollectionInput): Promise<number> {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new Error('La cantidad debe ser un entero ≥ 1');
  }
  const language = input.language ?? 'EN';
  await db.runAsync(
    `INSERT INTO collection_items (card_id, quantity, condition, is_foil, language)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(card_id, condition, is_foil, language) DO UPDATE SET
       quantity = quantity + excluded.quantity,
       updated_at = datetime('now')`,
    [input.cardId, input.quantity, input.condition, input.isFoil ? 1 : 0, language],
  );
  // lastInsertRowId isn't reliable on the upsert's UPDATE branch: resolve it by the unique key.
  const row = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM collection_items WHERE card_id = ? AND condition = ? AND is_foil = ? AND language = ?`,
    [input.cardId, input.condition, input.isFoil ? 1 : 0, language],
  );
  if (!row) throw new Error('Could not save the card to the collection');
  return row.id;
}

/** Sets the quantity; 0 deletes the row. */
export async function setQuantity(db: Db, itemId: number, quantity: number): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 0) throw new Error('Invalid quantity');
  if (quantity === 0) {
    await removeFromCollection(db, itemId);
    return;
  }
  await db.runAsync(`UPDATE collection_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?`, [
    quantity,
    itemId,
  ]);
}

export async function removeFromCollection(db: Db, itemId: number): Promise<void> {
  await db.runAsync('DELETE FROM collection_items WHERE id = ?', [itemId]);
}

function buildWhere(filters: CollectionFilters): { where: string; params: SqlParam[] } {
  const clauses: string[] = [];
  const params: SqlParam[] = [];
  const q = filters.query ? normalizeText(filters.query) : '';
  if (q) {
    clauses.push(`c.name_normalized LIKE ? ESCAPE '\\'`);
    params.push(`%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`);
  }
  if (filters.cardId) {
    clauses.push('c.id = ?');
    params.push(filters.cardId);
  }
  if (filters.setCode) {
    clauses.push('c.set_code = ?');
    params.push(filters.setCode);
  }
  if (filters.rarity) {
    clauses.push('c.rarity = ?');
    params.push(filters.rarity);
  }
  if (filters.domain) {
    clauses.push('(c.domain = ? OR c.domain_secondary = ?)');
    params.push(filters.domain, filters.domain);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

const ORDER_BY: Record<NonNullable<CollectionFilters['sort']>, string> = {
  recent: 'ci.updated_at DESC, ci.id DESC',
  name: 'c.name COLLATE NOCASE, c.set_code, c.collector_number',
  // Price of one copy: six $1 copies don't go before a $3 card.
  value: `COALESCE(${UNIT_PRICE_SQL}, 0) DESC, ci.quantity DESC, c.name COLLATE NOCASE`,
};

type CollectionJoinRow = CardRow & {
  item_id: number;
  card_id: string;
  quantity: number;
  condition: string;
  is_foil: number;
  language: string;
  added_at: string;
  updated_at: string;
  unit_price_cents: number | null;
};

export async function listCollection(db: Db, filters: CollectionFilters = {}): Promise<CollectionEntry[]> {
  const { where, params } = buildWhere(filters);
  const rows = await db.getAllAsync<CollectionJoinRow>(
    `SELECT ${CARD_COLUMNS},
       ci.id AS item_id, ci.card_id, ci.quantity, ci.condition, ci.is_foil, ci.language,
       ci.added_at, ci.updated_at, ${UNIT_PRICE_SQL} AS unit_price_cents
     FROM collection_items ci
     JOIN cards c ON c.id = ci.card_id
     ${where}
     ORDER BY ${ORDER_BY[filters.sort ?? 'recent']}`,
    params,
  );
  return rows.map((row) => {
    const itemRow: CollectionItemRow = {
      id: row.item_id,
      card_id: row.card_id,
      quantity: row.quantity,
      condition: row.condition,
      is_foil: row.is_foil,
      language: row.language,
      added_at: row.added_at,
      updated_at: row.updated_at,
    };
    return { ...mapCollectionItem(itemRow), card: mapCard(row), unitPriceCents: row.unit_price_cents };
  });
}

/** Collection totals (honoring filters, so the header matches the list). */
export async function getCollectionSummary(db: Db, filters: CollectionFilters = {}): Promise<CollectionSummary> {
  const { where, params } = buildWhere(filters);
  const row = await db.getFirstAsync<{ total_cards: number | null; unique_cards: number; total_value: number | null }>(
    `SELECT SUM(ci.quantity) AS total_cards,
            COUNT(DISTINCT ci.card_id) AS unique_cards,
            SUM(ci.quantity * COALESCE(${UNIT_PRICE_SQL}, 0)) AS total_value
     FROM collection_items ci
     JOIN cards c ON c.id = ci.card_id
     ${where}`,
    params,
  );
  return {
    totalCards: row?.total_cards ?? 0,
    uniqueCards: row?.unique_cards ?? 0,
    totalValueCents: row?.total_value ?? 0,
  };
}

/** Copies of a card the user already owns (for "You own 3" in the card details). */
export async function getOwnedCount(db: Db, cardId: string): Promise<number> {
  const row = await db.getFirstAsync<{ n: number | null }>(
    'SELECT SUM(quantity) AS n FROM collection_items WHERE card_id = ?',
    [cardId],
  );
  return row?.n ?? 0;
}

/** Copies owned of every card in the collection (card id → copies), for catalog badges. */
export async function getOwnedCounts(db: Db): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ card_id: string; n: number }>(
    'SELECT card_id, SUM(quantity) AS n FROM collection_items GROUP BY card_id',
    [],
  );
  return Object.fromEntries(rows.map((r) => [r.card_id, r.n]));
}

/** The cards added to the collection most recently (one entry per card, newest first). */
export async function getRecentlyAdded(db: Db, limit = 12): Promise<Card[]> {
  const rows = await db.getAllAsync<CardRow>(
    `SELECT ${CARD_COLUMNS}
     FROM cards c
     JOIN (SELECT card_id, MAX(added_at) AS added, MAX(id) AS last_id FROM collection_items GROUP BY card_id) r
       ON r.card_id = c.id
     ORDER BY r.added DESC, r.last_id DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map(mapCard);
}
