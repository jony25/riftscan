import type {
  CardCondition,
  CollectionEntry,
  CollectionSummary,
  Domain,
  Rarity,
} from '@/types/domain';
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

/** Precio unitario efectivo: foil usa precio foil y, si falta, el normal. */
const UNIT_PRICE_SQL = `CASE ci.is_foil WHEN 1 THEN COALESCE(c.price_foil_cents, c.price_normal_cents)
  ELSE c.price_normal_cents END`;

/**
 * Añade copias. Si ya existe la misma (carta, estado, foil, idioma) suma la cantidad.
 * Devuelve el id de la fila resultante.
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
  // lastInsertRowId no es fiable en la rama UPDATE del upsert: se resuelve por la clave única.
  const row = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM collection_items WHERE card_id = ? AND condition = ? AND is_foil = ? AND language = ?`,
    [input.cardId, input.condition, input.isFoil ? 1 : 0, language],
  );
  if (!row) throw new Error('No se pudo guardar la carta en la colección');
  return row.id;
}

/** Fija la cantidad; 0 elimina la fila. */
export async function setQuantity(db: Db, itemId: number, quantity: number): Promise<void> {
  if (!Number.isInteger(quantity) || quantity < 0) throw new Error('Cantidad inválida');
  if (quantity === 0) {
    await removeFromCollection(db, itemId);
    return;
  }
  await db.runAsync(
    `UPDATE collection_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?`,
    [quantity, itemId],
  );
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
  value: `(ci.quantity * COALESCE(${UNIT_PRICE_SQL}, 0)) DESC, c.name COLLATE NOCASE`,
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

/** Totales de la colección (respetando filtros, para que la cabecera cuadre con la lista). */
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

/** Copias que el usuario ya tiene de una carta (para mostrar "Tienes 3" en la ficha). */
export async function getOwnedCount(db: Db, cardId: string): Promise<number> {
  const row = await db.getFirstAsync<{ n: number | null }>(
    'SELECT SUM(quantity) AS n FROM collection_items WHERE card_id = ?',
    [cardId],
  );
  return row?.n ?? 0;
}
