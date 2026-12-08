import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getCollectionSummary } from '@/db/repositories/collection.repo';
import { getLatestPriceDate, getMostValuable, getTrends, type Trends } from '@/db/repositories/prices.repo';
import type { Card, CollectionSummary } from '@/types/domain';

export interface HomeData {
  trends: Trends;
  mostValuable: Card[];
  summary: CollectionSummary;
  latestPriceDate: string | null;
}

const TREND_DAYS = 7;
const CAROUSEL_SIZE = 12;

/**
 * Datos de Inicio: tendencias de precio, las más valiosas y el resumen de la colección.
 * Recarga al volver a la pestaña y cuando `priceVersion` cambia (precios nuevos descargados).
 */
export function useHomeData(priceVersion: number) {
  const db = useSQLiteContext();
  const [data, setData] = useState<HomeData | null>(null);
  const [focusTick, setFocusTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusTick((t) => t + 1);
    }, []),
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getTrends(db, { days: TREND_DAYS, limit: CAROUSEL_SIZE }),
      getMostValuable(db, CAROUSEL_SIZE),
      getCollectionSummary(db),
      getLatestPriceDate(db),
    ]).then(
      ([trends, mostValuable, summary, latestPriceDate]) => {
        if (!cancelled) setData({ trends, mostValuable, summary, latestPriceDate });
      },
      (e: unknown) => console.warn('[home] load failed', e),
    );
    return () => {
      cancelled = true;
    };
  }, [db, focusTick, priceVersion]);

  return data;
}
