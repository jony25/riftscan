import type { Card, CardMatchEntry, CardSet } from '@/types/domain';
import { makeCardId, normalizeText } from '@/utils/normalize';

import type { Db } from '../types';
import { CARD_COLUMNS, mapCard, mapSet, type CardRow, type SetRow } from './mappers';

export async function getCardById(db: Db, id: string): Promise<Card | null> {
  const row = await db.getFirstAsync<CardRow>(`SELECT ${CARD_COLUMNS} FROM cards c WHERE c.id = ?`, [id]);
  return row ? mapCard(row) : null;
}

/** Lookup exacto a partir del código leído por OCR (p.ej. 'AWK', '7' → 'AWK-007'). */
export async function getCardByCode(db: Db, setCode: string, collectorNumber: string): Promise<Card | null> {
  return getCardById(db, makeCardId(setCode, collectorNumber));
}

/** Búsqueda por prefijo/subcadena de nombre normalizado (buscador manual). */
export async function searchCardsByName(db: Db, query: string, limit = 20): Promise<Card[]> {
  const q = normalizeText(query);
  if (!q) return [];
  const rows = await db.getAllAsync<CardRow>(
    `SELECT ${CARD_COLUMNS} FROM cards c
     WHERE c.name_normalized LIKE ? ESCAPE '\\'
     ORDER BY (c.name_normalized LIKE ? ESCAPE '\\') DESC, c.name
     LIMIT ?`,
    [`%${escapeLike(q)}%`, `${escapeLike(q)}%`, limit],
  );
  return rows.map(mapCard);
}

/** Índice compacto del catálogo para el matcher del escáner (se carga una vez en memoria). */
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

/** Varias cartas por id, conservando el orden pedido (las inexistentes se omiten). */
export async function getCardsByIds(db: Db, ids: readonly string[]): Promise<Card[]> {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(', ');
  const rows = await db.getAllAsync<CardRow>(`SELECT ${CARD_COLUMNS} FROM cards c WHERE c.id IN (${placeholders})`, [
    ...ids,
  ]);
  const byId = new Map(rows.map((r) => [r.id, mapCard(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
