export type SqlParam = string | number | null;

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

/**
 * Subconjunto de `SQLiteDatabase` (expo-sqlite) que usa la capa de datos.
 * Los repositorios dependen de esta interfaz, no de expo-sqlite, para poder
 * testearlos en Node con un adaptador sobre `node:sqlite`.
 */
export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParam[]): Promise<RunResult>;
  getFirstAsync<T>(source: string, params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
