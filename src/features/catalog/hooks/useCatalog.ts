import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';

import { listSets } from '@/db/repositories/cards.repo';
import {
  browseCatalog,
  countCatalog,
  type CatalogCounts,
  type CatalogFilters,
} from '@/db/repositories/catalog.repo';
import { getOwnedCounts } from '@/db/repositories/collection.repo';
import type { Card, CardSet } from '@/types/domain';

/** Cards per query: enough to fill a few screens without loading the whole catalog. */
const PAGE_SIZE = 60;
/** Delay after typing in the search box before querying. */
const QUERY_DEBOUNCE_MS = 200;

/** The completion header counts the filtered cards whether or not they're owned. */
function forCounts(filters: CatalogFilters): CatalogFilters {
  return { ...filters, ownership: undefined };
}

/**
 * The catalog with filters, loaded a page at a time (`loadMore` at the end of the list),
 * plus copies owned per card and the completion counts. Coming back to the tab refreshes
 * only what owned cards may have changed, so the list keeps its scroll position.
 */
export function useCatalog(filters: CatalogFilters) {
  const db = useSQLiteContext();
  const [cards, setCards] = useState<Card[]>([]);
  const [counts, setCounts] = useState<CatalogCounts>({ total: 0, owned: 0 });
  const [owned, setOwned] = useState<Record<string, number>>({});
  const [sets, setSets] = useState<CardSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // Each new query bumps the generation: answers to an older query are dropped.
  const generation = useRef(0);
  const busy = useRef(false);

  // `filters` is a new object on every render: compare by value.
  const filtersKey = JSON.stringify(filters);

  useEffect(() => {
    const gen = ++generation.current;
    const current = JSON.parse(filtersKey) as CatalogFilters;
    const timer = setTimeout(() => {
      Promise.all([browseCatalog(db, current, PAGE_SIZE), countCatalog(db, forCounts(current))]).then(
        ([page, c]) => {
          if (gen !== generation.current) return;
          setCards(page);
          setCounts(c);
          setHasMore(page.length === PAGE_SIZE);
          setLoading(false);
        },
        (e: unknown) => console.warn('[catalog] load failed', e),
      );
    }, QUERY_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [db, filtersKey]);

  const loadMore = useCallback(() => {
    if (!hasMore || busy.current) return;
    busy.current = true;
    setLoadingMore(true);
    const gen = generation.current;
    browseCatalog(db, JSON.parse(filtersKey) as CatalogFilters, PAGE_SIZE, cards.length)
      .then(
        (page) => {
          if (gen !== generation.current) return;
          setCards((prev) => [...prev, ...page]);
          setHasMore(page.length === PAGE_SIZE);
        },
        (e: unknown) => console.warn('[catalog] next page failed', e),
      )
      .finally(() => {
        busy.current = false;
        setLoadingMore(false);
      });
  }, [db, filtersKey, hasMore, cards.length]);

  /** Copies owned and completion counts (after adding cards here or elsewhere). */
  const refreshOwned = useCallback(() => {
    getOwnedCounts(db).then(setOwned, (e: unknown) => console.warn('[catalog] owned counts failed', e));
    countCatalog(db, forCounts(JSON.parse(filtersKey) as CatalogFilters)).then(setCounts, () => {});
  }, [db, filtersKey]);

  useFocusEffect(refreshOwned);

  useEffect(() => {
    listSets(db).then(setSets, () => setSets([]));
  }, [db]);

  return { cards, counts, owned, sets, loading, hasMore, loadingMore, loadMore, refreshOwned };
}
