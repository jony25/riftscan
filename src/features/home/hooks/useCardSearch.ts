import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { searchCardsByName } from '@/db/repositories/cards.repo';
import type { Card } from '@/types/domain';

const DEBOUNCE_MS = 180;
const MAX_RESULTS = 40;

export interface CardSearch {
  /** La consulta tiene contenido (se muestra la lista de resultados en lugar de Inicio). */
  active: boolean;
  results: Card[];
  /** Hay una búsqueda en curso para la consulta actual. */
  searching: boolean;
}

/** Buscador por nombre o código, con espera tras teclear. `version` fuerza recargar (precios nuevos). */
export function useCardSearch(query: string, version = 0): CardSearch {
  const db = useSQLiteContext();
  const trimmed = query.trim();
  const [state, setState] = useState<{ key: string; results: Card[] }>({ key: '', results: [] });
  const key = `${trimmed}\u0000${version}`;

  useEffect(() => {
    if (!trimmed) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchCardsByName(db, trimmed, MAX_RESULTS).then(
        (results) => !cancelled && setState({ key, results }),
        (e: unknown) => {
          console.warn('[search] failed', e);
          if (!cancelled) setState({ key, results: [] });
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, trimmed, key]);

  const active = trimmed.length > 0;
  return {
    active,
    // Mientras llega la nueva búsqueda se mantienen los resultados anteriores (sin parpadeo).
    results: active ? state.results : [],
    searching: active && state.key !== key,
  };
}
