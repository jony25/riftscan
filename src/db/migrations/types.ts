export interface Migration {
  /** PRAGMA user_version after applying the migration. Consecutive from 1. */
  version: number;
  name: string;
  sql: string;
}
