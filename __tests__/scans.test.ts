/** @jest-environment node */
import { runMigrations } from '@/db/migrate';
import { clearScanHistory, listScanHistory, recordScan } from '@/db/repositories/scans.repo';
import { seedCatalog } from '@/db/seed/seed';
import { formatDateTime } from '@/utils/date';

import seedJson from './fixtures/demo.seed.json';
import { createTestDb } from './helpers/nodeDb';

describe('scan history', () => {
  it('lists scans newest first with their card, and clears them', async () => {
    const db = createTestDb();
    await runMigrations(db);
    await seedCatalog(db, seedJson);
    await recordScan(db, { cardId: 'AWK-001', method: 'ocr_code', confidence: 0.95, rawText: 'AWK 001/120' });
    await recordScan(db, { cardId: null, method: 'ocr_name', confidence: 0.4 });
    await recordScan(db, { cardId: 'SHF-018', method: 'manual', confidence: 1.4, rawText: 'rift sab' });

    const items = await listScanHistory(db);
    expect(items.map((i) => [i.card?.id ?? null, i.method, i.confidence])).toEqual([
      ['SHF-018', 'manual', 1], // confidence clamped to 1
      [null, 'ocr_name', 0.4],
      ['AWK-001', 'ocr_code', 0.95],
    ]);
    expect(items[0].card?.name).toBe('Rift Saboteur');
    expect(items[0].rawText).toBe('rift sab');
    expect(items[0].scannedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    expect(await listScanHistory(db, 1)).toHaveLength(1);

    await clearScanHistory(db);
    expect(await listScanHistory(db)).toEqual([]);
    db.close();
  });
});

describe('formatDateTime', () => {
  const utc = '2026-12-09 10:05:00';
  const local = new Date(Date.UTC(2026, 11, 9, 10, 5));
  const hhmm = `${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;

  it('shows the local time, without the year in the current year', () => {
    const now = new Date(2026, 11, 20);
    expect(formatDateTime(utc, 'en', now)).toBe(`Dec ${local.getDate()}, ${hhmm}`);
    expect(formatDateTime(utc, 'es', now)).toBe(`${local.getDate()} dic, ${hhmm}`);
  });

  it('adds the year for other years and rejects garbage', () => {
    expect(formatDateTime(utc, 'en', new Date(2027, 5, 1))).toBe(`Dec ${local.getDate()}, 2026, ${hhmm}`);
    expect(formatDateTime('2026-12-09T10:05:00Z', 'en', new Date(2026, 11, 20))).toBe(
      `Dec ${local.getDate()}, ${hhmm}`,
    );
    expect(formatDateTime('nope', 'en')).toBe('');
  });
});
