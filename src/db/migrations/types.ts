export interface Migration {
  /** Valor de PRAGMA user_version tras aplicar la migración. Consecutivo desde 1. */
  version: number;
  name: string;
  sql: string;
}
