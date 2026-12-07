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
/** Espera tras teclear en el buscador antes de consultar. */
const QUERY_DEBOUNCE_MS = 200;

/**
 * Colección filtrada + totales (que respetan los mismos filtros) + sets para los chips.
 * Recarga al volver a la pestaña, para recoger lo añadido desde el escáner.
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

  // `filters` es un objeto nuevo en cada render: se compara por valor.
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

  return { entries, summary, sets, loading };
}
