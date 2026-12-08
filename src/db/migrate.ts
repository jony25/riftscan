import { MIGRATIONS, type Migration } from './migrations';
import type { Db } from './types';

/** Applies connection PRAGMAs and pending migrations. Returns the final version. */
export async function runMigrations(db: Db, migrations: readonly Migration[] = MIGRATIONS): Promise<number> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let current = row?.user_version ?? 0;

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    if (migration.version !== current + 1) {
      throw new Error(`Migration ${migration.version} out of order (current version ${current})`);
    }
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      // PRAGMA takes no parameters; version is an integer we control.
      await db.execAsync(`PRAGMA user_version = ${Math.trunc(migration.version)}`);
    });
    current = migration.version;
  }
  return current;
}
