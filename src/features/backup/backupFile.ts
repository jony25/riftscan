import { Directory, File } from 'expo-file-system';

import { readBackupData } from '@/db/repositories/backup.repo';
import { listCollection } from '@/db/repositories/collection.repo';
import type { Db } from '@/db/types';
import type { BackupData } from '@/types/backup';

import { BackupError, backupFileName, describeBackup, parseBackup, serializeBackup } from './backupFormat';
import { collectionTextFileName, collectionToText } from './collectionText';

/** A backup this big is not ours (a real one is a few hundred KB at most). */
const MAX_BYTES = 20 * 1024 * 1024;

export type ExportResult =
  { status: 'canceled' } | { status: 'saved'; fileName: string; copies: number; decks: number };

const isCancel = (e: unknown) => e instanceof Error && /cancel/i.test(e.message);

/** Asks for a folder (Downloads, Drive…); `null` when the picker is closed. */
async function pickFolder(): Promise<Directory | null> {
  try {
    return await Directory.pickDirectoryAsync();
  } catch (e) {
    if (isCancel(e)) return null;
    throw e;
  }
}

/** Asks for a folder (Downloads, Drive…) and writes the backup file there. */
export async function exportBackupToFolder(db: Db): Promise<ExportResult> {
  const data = await readBackupData(db);
  const folder = await pickFolder();
  if (!folder) return { status: 'canceled' };
  const fileName = backupFileName();
  const file = folder.createFile(fileName, 'application/json');
  await file.write(serializeBackup(data));
  return { status: 'saved', fileName, ...describeBackup(data) };
}

export type TextExportResult = { status: 'canceled' } | { status: 'saved'; fileName: string };

/** Asks for a folder and writes the collection there as a readable list (by card name). */
export async function exportCollectionText(db: Db): Promise<TextExportResult> {
  const entries = await listCollection(db, { sort: 'name' });
  const folder = await pickFolder();
  if (!folder) return { status: 'canceled' };
  const fileName = collectionTextFileName();
  const file = folder.createFile(fileName, 'text/plain');
  await file.write(collectionToText(entries));
  return { status: 'saved', fileName };
}

/** Lets the user pick a backup file and reads it. `null` when the picker is closed. */
export async function pickBackupFile(): Promise<BackupData | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/*', 'application/octet-stream'] });
  if (picked.canceled) return null;
  if (picked.result.size > MAX_BYTES) throw new BackupError('invalid', 'Invalid backup: file too large');
  return parseBackup(await picked.result.text());
}
