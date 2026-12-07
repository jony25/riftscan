import type { SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrate';
import { seedCatalog } from './seed/seed';

export const DB_NAME = 'riftscan.db';

/** `onInit` de `<SQLiteProvider>`: migraciones + seed del catálogo de prueba. */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await runMigrations(db);
  await seedCatalog(db);
}
