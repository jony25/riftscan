import { migration001 } from './001_init';
import { migration002 } from './002_promo_secondary_domain';
import { migration003 } from './003_prices';
import { migration004 } from './004_decks';
import type { Migration } from './types';

/** Strict order. To add one: create NNN_name.ts and append it. Never edit a published one. */
export const MIGRATIONS: readonly Migration[] = [migration001, migration002, migration003, migration004];

export type { Migration } from './types';
