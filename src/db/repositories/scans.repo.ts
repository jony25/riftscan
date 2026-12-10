import type { Card, ScanMethod } from '@/types/domain';

import type { Db } from '../types';
import { CARD_COLUMNS, mapCard, type CardRow } from './mappers';

export interface RecordScanInput {
  cardId: string | null;
  method: ScanMethod;
  confidence: number;
  rawText?: string | null;
}

export async function recordScan(db: Db, input: RecordScanInput): Promise<void> {
  const confidence = Math.min(1, Math.max(0, input.confidence));
  await db.runAsync('INSERT INTO scan_history (card_id, method, confidence, raw_text) VALUES (?, ?, ?, ?)', [
    input.cardId,
    input.method,
    confidence,
    input.rawText ?? null,
  ]);
}

export interface ScanHistoryItem {
  id: number;
  /** UTC, as SQLite's datetime('now') writes it: 'YYYY-MM-DD HH:MM:SS'. */
  scannedAt: string;
  method: ScanMethod;
  confidence: number;
  rawText: string | null;
  /** null when the scan didn't match a card or the card left the catalog. */
  card: Card | null;
}

/** Latest scans first, with their card. */
export async function listScanHistory(db: Db, limit = 200): Promise<ScanHistoryItem[]> {
  const rows = await db.getAllAsync<
    {
      scan_id: number;
      scanned_at: string;
      method: string;
      confidence: number;
      raw_text: string | null;
    } & Partial<CardRow>
  >(
    `SELECT sh.id AS scan_id, sh.scanned_at, sh.method, sh.confidence, sh.raw_text, ${CARD_COLUMNS}
     FROM scan_history sh LEFT JOIN cards c ON c.id = sh.card_id
     ORDER BY sh.scanned_at DESC, sh.id DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map((r) => ({
    id: r.scan_id,
    scannedAt: r.scanned_at,
    // The CHECK constraint guarantees a valid method.
    method: r.method as ScanMethod,
    confidence: r.confidence,
    rawText: r.raw_text,
    card: r.id ? mapCard(r as CardRow) : null,
  }));
}

export async function clearScanHistory(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM scan_history', []);
}
