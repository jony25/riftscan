import { migration001 } from './001_init';
import type { Migration } from './types';

/** Orden estricto. Para añadir una: crear NNN_nombre.ts y añadirla al final. Nunca editar una ya publicada. */
export const MIGRATIONS: readonly Migration[] = [migration001];

export type { Migration } from './types';
