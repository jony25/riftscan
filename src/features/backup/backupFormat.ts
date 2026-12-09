import type { BackupCollectionItem, BackupData, BackupDeck, BackupDeckLine } from '@/types/backup';
import { CONDITIONS, DECK_SECTIONS } from '@/types/domain';

/** Bump when the file layout changes in a way older app versions can't read. */
export const BACKUP_FORMAT = 1;
const APP_ID = 'RiftScan';

export interface BackupFile extends BackupData {
  app: typeof APP_ID;
  format: number;
  exportedAt: string;
}

export type BackupErrorCode = 'invalid' | 'newer';

export class BackupError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

export function serializeBackup(data: BackupData, now: Date = new Date()): string {
  const file: BackupFile = { app: APP_ID, format: BACKUP_FORMAT, exportedAt: now.toISOString(), ...data };
  return JSON.stringify(file, null, 2);
}

/** `riftscan-backup-2026-12-09.json`, in local time. */
export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `riftscan-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

// ---------- Parsing (the file may come from anywhere: validate everything) ----------

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const invalid = (what: string): never => {
  throw new BackupError('invalid', `Invalid backup: ${what}`);
};

function str(o: Obj, key: string, where: string, max = 200): string {
  const v = o[key];
  if (typeof v !== 'string' || !v.trim() || v.length > max) return invalid(`${where}.${key}`);
  return v.trim();
}

function quantity(o: Obj, where: string): number {
  const v = o.quantity;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 9999) return invalid(`${where}.quantity`);
  return v;
}

/** SQLite `datetime('now')` format; anything else is dropped (the restore uses "now"). */
const SQLITE_DATETIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
function timestamp(v: unknown): string | null {
  return typeof v === 'string' && SQLITE_DATETIME.test(v) ? v : null;
}

function oneOf<T extends string>(values: readonly T[], v: unknown, where: string): T {
  return (values as readonly unknown[]).includes(v) ? (v as T) : invalid(where);
}

function parseItem(v: unknown, i: number): BackupCollectionItem {
  const where = `collection[${i}]`;
  if (!isObj(v)) return invalid(where);
  const language = v.language === undefined ? 'EN' : str(v, 'language', where, 10);
  return {
    cardId: str(v, 'cardId', where, 40),
    name: typeof v.name === 'string' ? v.name.slice(0, 200) : '',
    quantity: quantity(v, where),
    condition: oneOf(CONDITIONS, v.condition ?? 'NM', `${where}.condition`),
    foil: v.foil === true,
    language,
    addedAt: timestamp(v.addedAt),
    updatedAt: timestamp(v.updatedAt),
  };
}

function parseLine(v: unknown, where: string): BackupDeckLine {
  if (!isObj(v)) return invalid(where);
  const cardId = v.cardId === null || v.cardId === undefined ? null : str(v, 'cardId', where, 40);
  return {
    section: oneOf(DECK_SECTIONS, v.section ?? 'main', `${where}.section`),
    quantity: quantity(v, where),
    name: str(v, 'name', where),
    cardId,
  };
}

function parseDeck(v: unknown, i: number): BackupDeck {
  const where = `decks[${i}]`;
  if (!isObj(v)) return invalid(where);
  if (!Array.isArray(v.cards)) return invalid(`${where}.cards`);
  return {
    name: str(v, 'name', where, 80),
    createdAt: timestamp(v.createdAt),
    updatedAt: timestamp(v.updatedAt),
    cards: v.cards.map((line, j) => parseLine(line, `${where}.cards[${j}]`)),
  };
}

/** Reads a backup file's text. Throws `BackupError` ('invalid' or 'newer') when it can't be restored. */
export function parseBackup(text: string): BackupData {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return invalid('not JSON');
  }
  if (!isObj(json) || json.app !== APP_ID) return invalid('not a RiftScan backup');
  if (typeof json.format !== 'number' || !Number.isInteger(json.format) || json.format < 1) return invalid('format');
  if (json.format > BACKUP_FORMAT) {
    throw new BackupError('newer', `Backup format ${json.format} needs a newer version of RiftScan`);
  }
  if (!Array.isArray(json.collection) || !Array.isArray(json.decks)) return invalid('missing collection or decks');
  return { collection: json.collection.map(parseItem), decks: json.decks.map(parseDeck) };
}

/** Totals shown before restoring. */
export function describeBackup(data: BackupData): { copies: number; decks: number } {
  return { copies: data.collection.reduce((sum, item) => sum + item.quantity, 0), decks: data.decks.length };
}
