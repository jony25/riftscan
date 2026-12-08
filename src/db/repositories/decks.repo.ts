import type { Deck, DeckEntry, DeckListItem, DeckSection, OwnedPrinting } from '@/types/domain';

import type { Db } from '../types';
import { CARD_COLUMNS, mapCard, type CardRow } from './mappers';

export interface DeckLineInput {
  section: DeckSection;
  quantity: number;
  rawName: string;
  cardId: string | null;
}

interface DeckRow {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

function mapDeck(row: DeckRow): Deck {
  return { id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at };
}

/** Chunk size for `IN (...)` lists, below the classic SQLite limit of 999 parameters. */
const IN_CHUNK = 500;

function cleanName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (!trimmed) throw new Error('Deck name is required');
  return trimmed.slice(0, 80);
}

async function insertLines(db: Db, deckId: number, lines: readonly DeckLineInput[]): Promise<void> {
  let position = 0;
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new Error('Quantity must be an integer ≥ 1');
    await db.runAsync(
      'INSERT INTO deck_cards (deck_id, position, section, quantity, raw_name, card_id) VALUES (?, ?, ?, ?, ?, ?)',
      [deckId, position++, line.section, line.quantity, line.rawName, line.cardId],
    );
  }
}

export async function createDeck(db: Db, name: string, lines: readonly DeckLineInput[]): Promise<number> {
  let id = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync('INSERT INTO decks (name) VALUES (?)', [cleanName(name)]);
    id = res.lastInsertRowId;
    await insertLines(db, id, lines);
  });
  return id;
}

/** Renames the deck and replaces its whole list. */
export async function updateDeck(db: Db, id: number, name: string, lines: readonly DeckLineInput[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync("UPDATE decks SET name = ?, updated_at = datetime('now') WHERE id = ?", [
      cleanName(name),
      id,
    ]);
    if (res.changes === 0) throw new Error(`Deck ${id} not found`);
    await db.runAsync('DELETE FROM deck_cards WHERE deck_id = ?', [id]);
    await insertLines(db, id, lines);
  });
}

export async function deleteDeck(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM decks WHERE id = ?', [id]);
}

/**
 * Every deck with its card count, how many of those cards you own (by name, any printing,
 * never more than the deck asks for) and a cover card (legend, else champion, else the first card).
 */
export async function listDecks(db: Db): Promise<DeckListItem[]> {
  const rows = await db.getAllAsync<
    DeckRow & { total_cards: number; owned_cards: number; unresolved_lines: number; cover_card_id: string | null }
  >(
    `WITH owned AS (
       SELECT c.name_normalized AS name, SUM(ci.quantity) AS qty
       FROM collection_items ci JOIN cards c ON c.id = ci.card_id
       GROUP BY c.name_normalized
     ),
     needed AS (
       SELECT dc.deck_id, c.name_normalized AS name, SUM(dc.quantity) AS qty
       FROM deck_cards dc JOIN cards c ON c.id = dc.card_id
       GROUP BY dc.deck_id, c.name_normalized
     )
     SELECT d.id, d.name, d.created_at, d.updated_at,
       (SELECT COALESCE(SUM(quantity), 0) FROM deck_cards WHERE deck_id = d.id) AS total_cards,
       (SELECT COALESCE(SUM(MIN(n.qty, COALESCE(o.qty, 0))), 0)
          FROM needed n LEFT JOIN owned o ON o.name = n.name WHERE n.deck_id = d.id) AS owned_cards,
       (SELECT COUNT(*) FROM deck_cards WHERE deck_id = d.id AND card_id IS NULL) AS unresolved_lines,
       (SELECT card_id FROM deck_cards
          WHERE deck_id = d.id AND card_id IS NOT NULL
          ORDER BY section = 'legend' DESC, section = 'champion' DESC, position
          LIMIT 1) AS cover_card_id
     FROM decks d
     ORDER BY d.updated_at DESC, d.id DESC`,
    [],
  );
  return rows.map((r) => ({
    ...mapDeck(r),
    totalCards: r.total_cards,
    ownedCards: r.owned_cards,
    unresolvedLines: r.unresolved_lines,
    coverCardId: r.cover_card_id,
  }));
}

export async function getDeck(db: Db, id: number): Promise<{ deck: Deck; entries: DeckEntry[] } | null> {
  const deck = await db.getFirstAsync<DeckRow>('SELECT id, name, created_at, updated_at FROM decks WHERE id = ?', [id]);
  if (!deck) return null;
  const rows = await db.getAllAsync<
    { dc_id: number; position: number; section: string; quantity: number; raw_name: string } & Partial<CardRow>
  >(
    `SELECT dc.id AS dc_id, dc.position, dc.section, dc.quantity, dc.raw_name, ${CARD_COLUMNS}
     FROM deck_cards dc LEFT JOIN cards c ON c.id = dc.card_id
     WHERE dc.deck_id = ?
     ORDER BY dc.position`,
    [id],
  );
  return {
    deck: mapDeck(deck),
    entries: rows.map((r) => ({
      id: r.dc_id,
      position: r.position,
      // The CHECK constraint guarantees a valid section.
      section: r.section as DeckSection,
      quantity: r.quantity,
      rawName: r.raw_name,
      card: r.id ? mapCard(r as CardRow) : null,
    })),
  };
}

/**
 * Printings in the collection for each of the given card names (any set, foil or not),
 * keyed by normalized name. Used to show what you own and where to find it.
 */
export async function getOwnedPrintingsByName(
  db: Db,
  names: readonly string[],
): Promise<Map<string, OwnedPrinting[]>> {
  const result = new Map<string, OwnedPrinting[]>();
  const unique = [...new Set(names)];
  for (let i = 0; i < unique.length; i += IN_CHUNK) {
    const chunk = unique.slice(i, i + IN_CHUNK);
    const rows = await db.getAllAsync<{
      name: string;
      card_id: string;
      set_code: string;
      collector_number: string;
      is_foil: number;
      quantity: number;
    }>(
      `SELECT c.name_normalized AS name, c.id AS card_id, c.set_code, c.collector_number, ci.is_foil,
              SUM(ci.quantity) AS quantity
       FROM collection_items ci JOIN cards c ON c.id = ci.card_id
       WHERE c.name_normalized IN (${chunk.map(() => '?').join(', ')})
       GROUP BY c.id, ci.is_foil
       ORDER BY c.set_code, c.collector_number, ci.is_foil`,
      chunk,
    );
    for (const r of rows) {
      const list = result.get(r.name) ?? [];
      list.push({
        cardId: r.card_id,
        setCode: r.set_code,
        collectorNumber: r.collector_number,
        isFoil: r.is_foil === 1,
        quantity: r.quantity,
      });
      result.set(r.name, list);
    }
  }
  return result;
}
