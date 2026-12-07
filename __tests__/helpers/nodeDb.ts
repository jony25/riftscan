import { DatabaseSync } from 'node:sqlite';

import type { Db, RunResult, SqlParam } from '@/db/types';

/** Adaptador en memoria de `Db` sobre `node:sqlite` para testear repositorios sin dispositivo. */
export function createTestDb(): Db & { close(): void } {
  const raw = new DatabaseSync(':memory:');
  let depth = 0;

  return {
    async execAsync(source: string) {
      raw.exec(source);
    },
    async runAsync(source: string, params: SqlParam[]): Promise<RunResult> {
      const res = raw.prepare(source).run(...params);
      return { lastInsertRowId: Number(res.lastInsertRowid), changes: Number(res.changes) };
    },
    async getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null> {
      return (raw.prepare(source).get(...params) as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]> {
      return raw.prepare(source).all(...params) as T[];
    },
    async withTransactionAsync(task: () => Promise<void>) {
      const sp = `sp${depth++}`;
      raw.exec(`SAVEPOINT ${sp}`);
      try {
        await task();
        raw.exec(`RELEASE ${sp}`);
      } catch (e) {
        raw.exec(`ROLLBACK TO ${sp}; RELEASE ${sp}`);
        throw e;
      } finally {
        depth--;
      }
    },
    close() {
      raw.close();
    },
  };
}
