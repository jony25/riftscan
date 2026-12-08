import { migration001 } from './001_init';
import { migration002 } from './002_promo_secondary_domain';
import { migration003 } from './003_prices';
import type { Migration } from './types';

/** Orden estricto. Para añadir una: crear NNN_nombre.ts y añadirla al final. Nunca editar una ya publicada. */
export const MIGRATIONS: readonly Migration[] = [migration001, migration002, migration003];

export type { Migration } from './types';
