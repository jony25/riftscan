import type { Card, CardType, Domain, Rarity } from '@/types/domain';
import { makeCardId, normalizeText } from '@/utils/normalize';

import type { Db, SqlParam } from '../types';
import { CARD_COLUMNS, mapCard, type CardRow } from './mappers';

export type CatalogSort = 'number' | 'name' | 'price_desc' | 'price_asc';
export type Ownership = 'owned' | 'missing';

/** Filters for browsing the whole catalog (not just the collection). */
export interface CatalogFilters {
  /** Words of the name in any order, or a collector code ('OGN-12'). */
  query?: string;
  setCode?: string;
  rarity?: Rarity;
  domain?: Domain;
  type?: CardType;
  ownership?: Ownership;
  sort?: CatalogSort;
}

export interface CatalogCounts {
  /** Cards matching the filters. */
  total: number;
  /** Of those, the ones with at least one copy in the collection. */
  owned: number;
}

/** 'ogn 12', 'OGN-012', 'ogn012' → collector code. */
const CODE_QUERY_RE = /^([a-z]{2,3})\s*[-·#]?\s*(\d{1,3}[a-z]?)$/i;
/** Reference price of a card: normal, or foil when there's no normal price. */
const PRICE_SQL = 'COALESCE(c.price_normal_cents, c.price_foil_cents)';
const OWNED_SQL = 'EXISTS (SELECT 1 FROM collection_items ci WHERE ci.card_id = c.id)';

const ORDER_BY: Record<CatalogSort, string> = {
  // Newest set first, then collector number ('7' before '12', '100a' after '100').
  // Plain numbers ('001', '100a') before runes, tokens and specials ('r01', 't03', 'sp4').
  number: `s.release_date DESC, c.set_code, (c.collector_number GLOB '[0-9]*') DESC, CAST(c.collector_number AS INTEGER), c.collector_number`,
  name: 'c.name COLLATE NOCASE, s.release_date DESC, c.set_code, c.collector_number',
  // Cards without a price always go last.
  price_desc: `(${PRICE_SQL} IS NULL), ${PRICE_SQL} DESC, c.name COLLATE NOCASE`,
  price_asc: `(${PRICE_SQL} IS NULL), ${PRICE_SQL} ASC, c.name COLLATE NOCASE`,
};

function buildWhere(filters: CatalogFilters): { where: string; params: SqlParam[] } {
  const clauses: string[] = [];
  const params: SqlParam[] = [];

  const raw = filters.query?.trim() ?? '';
  const words = normalizeText(raw).split(' ').filter(Boolean).slice(0, 5);
  if (words.length > 0) {
    const nameClause = words.map(() => `c.name_normalized LIKE ? ESCAPE '\\'`).join(' AND ');
    const nameParams = words.map((w) => `%${escapeLike(w)}%`);
    const code = CODE_QUERY_RE.exec(raw);
    if (code) {
      clauses.push(`(c.id = ? OR (${nameClause}))`);
      params.push(makeCardId(code[1].toUpperCase(), code[2]), ...nameParams);
    } else {
      clauses.push(`(${nameClause})`);
      params.push(...nameParams);
    }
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
  if (filters.type) {
    clauses.push('c.type = ?');
    params.push(filters.type);
  }
  if (filters.ownership === 'owned') clauses.push(OWNED_SQL);
  if (filters.ownership === 'missing') clauses.push(`NOT ${OWNED_SQL}`);
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

/** One page of the catalog with the filters and sort applied. */
export async function browseCatalog(db: Db, filters: CatalogFilters, limit: number, offset = 0): Promise<Card[]> {
  const { where, params } = buildWhere(filters);
  const rows = await db.getAllAsync<CardRow>(
    `SELECT ${CARD_COLUMNS}
     FROM cards c
     LEFT JOIN sets s ON s.code = c.set_code
     ${where}
     ORDER BY ${ORDER_BY[filters.sort ?? 'number']}, c.id
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return rows.map(mapCard);
}

/** How many cards match the filters and how many of them the user owns. */
export async function countCatalog(db: Db, filters: CatalogFilters): Promise<CatalogCounts> {
  const { where, params } = buildWhere(filters);
  const row = await db.getFirstAsync<{ total: number; owned: number | null }>(
    `SELECT COUNT(*) AS total, SUM(${OWNED_SQL}) AS owned FROM cards c ${where}`,
    params,
  );
  return { total: row?.total ?? 0, owned: row?.owned ?? 0 };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
