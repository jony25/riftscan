import type { Card, CardMatchEntry, CardSet } from '@/types/domain';
import { makeCardId, normalizeText } from '@/utils/normalize';

import type { Db } from '../types';
import { CARD_COLUMNS, mapCard, mapSet, type CardRow, type SetRow } from './mappers';

export async function getCardById(db: Db, id: string): Promise<Card | null> {
  const row = await db.getFirstAsync<CardRow>(`SELECT ${CARD_COLUMNS} FROM cards c WHERE c.id = ?`, [id]);
  return row ? mapCard(row) : null;
}

/** Exact lookup from the code read by OCR (e.g. 'AWK', '7' → 'AWK-007'). */
export async function getCardByCode(db: Db, setCode: string, collectorNumber: string): Promise<Card | null> {
  return getCardById(db, makeCardId(setCode, collectorNumber));
}

/** 'ogn 12', 'OGN-012', 'ogn012' → collector code. */
const CODE_QUERY_RE = /^([a-z]{3})\s*[-·#]?\s*(\d{1,3}[a-z]?)$/i;

/**
 * Manual search: every word must appear in the normalized name (in any
 * order); names starting with the query come first. 'OGN-12' searches by code.
 */
export async function searchCardsByName(db: Db, query: string, limit = 20): Promise<Card[]> {
  const code = CODE_QUERY_RE.exec(query.trim());
  if (code) {
    const card = await getCardByCode(db, code[1].toUpperCase(), code[2]);
    if (card) return [card];
  }
  const q = normalizeText(query);
  if (!q) return [];
  const words = q.split(' ').filter(Boolean).slice(0, 5);
  const where = words.map(() => `c.name_normalized LIKE ? ESCAPE '\\'`).join(' AND ');
  const rows = await db.getAllAsync<CardRow>(
    `SELECT ${CARD_COLUMNS} FROM cards c
     WHERE ${where}
     ORDER BY (c.name_normalized LIKE ? ESCAPE '\\') DESC, c.name, c.set_code, c.collector_number
     LIMIT ?`,
    [...words.map((w) => `%${escapeLike(w)}%`), `${escapeLike(q)}%`, limit],
  );
  return rows.map(mapCard);
}

/** Compact catalog index for the scanner matcher (loaded into memory once). */
export async function getMatchIndex(db: Db): Promise<CardMatchEntry[]> {
  const rows = await db.getAllAsync<{
    id: string;
    set_code: string;
    collector_number: string;
    name_normalized: string;
    art_phash: string | null;
  }>('SELECT id, set_code, collector_number, name_normalized, art_phash FROM cards', []);
  return rows.map((r) => ({
    id: r.id,
    setCode: r.set_code,
    collectorNumber: r.collector_number,
    nameNormalized: r.name_normalized,
    artPhash: r.art_phash,
  }));
}

export async function listSets(db: Db): Promise<CardSet[]> {
  const rows = await db.getAllAsync<SetRow>(
    'SELECT code, name, release_date, total_cards FROM sets ORDER BY release_date, code',
    [],
  );
  return rows.map(mapSet);
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Several cards by id, keeping the requested order (missing ones are skipped). */
export async function getCardsByIds(db: Db, ids: readonly string[]): Promise<Card[]> {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(', ');
  const rows = await db.getAllAsync<CardRow>(`SELECT ${CARD_COLUMNS} FROM cards c WHERE c.id IN (${placeholders})`, [
    ...ids,
  ]);
  const byId = new Map(rows.map((r) => [r.id, mapCard(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
