import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { searchCardsByName } from '@/db/repositories/cards.repo';
import type { Card } from '@/types/domain';

const DEBOUNCE_MS = 180;
export const MAX_SEARCH_RESULTS = 40;

export interface CardSearch {
  /** The query is not empty (the result list replaces the Home content). */
  active: boolean;
  results: Card[];
  /** A search for the current query is in flight. */
  searching: boolean;
}

/** Search by name or code, debounced while typing. Bumping `version` reloads (new prices). */
export function useCardSearch(query: string, version = 0): CardSearch {
  const db = useSQLiteContext();
  const trimmed = query.trim();
  const [state, setState] = useState<{ key: string; results: Card[] }>({ key: '', results: [] });
  const key = `${trimmed}\u0000${version}`;

  useEffect(() => {
    if (!trimmed) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchCardsByName(db, trimmed, MAX_SEARCH_RESULTS).then(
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
    // Keep the previous results until the new search arrives (no flicker).
    results: active ? state.results : [],
    searching: active && state.key !== key,
  };
}
