import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { listSets } from '@/db/repositories/cards.repo';
import {
  getCollectionSummary,
  listCollection,
  type CollectionFilters,
} from '@/db/repositories/collection.repo';
import type { CardSet, CollectionEntry, CollectionSummary } from '@/types/domain';

const EMPTY_SUMMARY: CollectionSummary = { totalCards: 0, uniqueCards: 0, totalValueCents: 0 };
/** Delay after typing in the search box before querying. */
const QUERY_DEBOUNCE_MS = 200;

/**
 * Filtered collection + totals (honoring the same filters) + sets for the chips.
 * Reloads when the tab regains focus, to pick up cards added from the scanner.
 */
export function useCollection(filters: CollectionFilters) {
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<CollectionEntry[]>([]);
  const [summary, setSummary] = useState<CollectionSummary>(EMPTY_SUMMARY);
  const [sets, setSets] = useState<CardSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [focusTick, setFocusTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusTick((t) => t + 1);
    }, []),
  );

  // `filters` is a new object on every render: compare by value.
  const filtersKey = JSON.stringify(filters);
  useEffect(() => {
    let cancelled = false;
    const current = JSON.parse(filtersKey) as CollectionFilters;
    const timer = setTimeout(() => {
      Promise.all([listCollection(db, current), getCollectionSummary(db, current)]).then(
        ([list, sum]) => {
          if (cancelled) return;
          setEntries(list);
          setSummary(sum);
          setLoading(false);
        },
        (e: unknown) => console.warn('[collection] load failed', e),
      );
    }, QUERY_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [db, filtersKey, focusTick]);

  useEffect(() => {
    listSets(db).then(setSets, () => setSets([]));
  }, [db]);

  const reload = useCallback(() => setFocusTick((t) => t + 1), []);

  return { entries, summary, sets, loading, reload };
}
