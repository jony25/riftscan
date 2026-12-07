import type { ScanMethod } from '@/types/domain';

import type { Db } from '../types';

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
