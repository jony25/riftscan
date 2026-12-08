export type SqlParam = string | number | null;

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

/**
 * Subset of `SQLiteDatabase` (expo-sqlite) used by the data layer.
 * Repositories depend on this interface, not on expo-sqlite, so they can
 * be tested in Node with an adapter over `node:sqlite`.
 */
export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParam[]): Promise<RunResult>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
