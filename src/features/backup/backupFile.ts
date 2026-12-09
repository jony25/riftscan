import { Directory, File } from 'expo-file-system';

import { readBackupData } from '@/db/repositories/backup.repo';
import type { Db } from '@/db/types';
import type { BackupData } from '@/types/backup';

import { BackupError, backupFileName, describeBackup, parseBackup, serializeBackup } from './backupFormat';

/** A backup this big is not ours (a real one is a few hundred KB at most). */
const MAX_BYTES = 20 * 1024 * 1024;

export type ExportResult =
  | { status: 'canceled' }
  | { status: 'saved'; fileName: string; copies: number; decks: number };

const isCancel = (e: unknown) => e instanceof Error && /cancel/i.test(e.message);

/** Asks for a folder (Downloads, Drive…) and writes the backup file there. */
export async function exportBackupToFolder(db: Db): Promise<ExportResult> {
  const data = await readBackupData(db);
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (e) {
    if (isCancel(e)) return { status: 'canceled' };
    throw e;
  }
  const fileName = backupFileName();
  const file = folder.createFile(fileName, 'application/json');
  await file.write(serializeBackup(data));
  return { status: 'saved', fileName, ...describeBackup(data) };
}

/** Lets the user pick a backup file and reads it. `null` when the picker is closed. */
export async function pickBackupFile(): Promise<BackupData | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/*', 'application/octet-stream'] });
  if (picked.canceled) return null;
  if (picked.result.size > MAX_BYTES) throw new BackupError('invalid', 'Invalid backup: file too large');
  return parseBackup(await picked.result.text());
}
