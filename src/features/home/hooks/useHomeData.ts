import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getCardsByIds } from '@/db/repositories/cards.repo';
import { getCollectionSummary, getRecentlyAdded } from '@/db/repositories/collection.repo';
import { listDecks } from '@/db/repositories/decks.repo';
import { getLatestPriceDate, getMostValuable, getTrends, type Trends } from '@/db/repositories/prices.repo';
import type { Card, CollectionSummary, DeckListItem } from '@/types/domain';

export interface HomeData {
  trends: Trends;
  mostValuable: Card[];
  summary: CollectionSummary;
  latestPriceDate: string | null;
  recentlyAdded: Card[];
  /** The decks edited last, with their cover cards. */
  decks: DeckListItem[];
  deckCovers: Map<string, Card>;
}

const TREND_DAYS = 7;
const CAROUSEL_SIZE = 12;
const HOME_DECKS = 3;

/**
 * Home data: price trends, most valuable cards, the collection summary, recently added cards and decks.
 * Reloads when the tab regains focus and when `priceVersion` changes (new prices downloaded).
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
      getRecentlyAdded(db, CAROUSEL_SIZE),
      listDecks(db).then(async (all) => {
        const decks = all.slice(0, HOME_DECKS);
        const covers = await getCardsByIds(
          db,
          decks.flatMap((d) => (d.coverCardId ? [d.coverCardId] : [])),
        );
        return { decks, deckCovers: new Map(covers.map((c) => [c.id, c])) };
      }),
    ]).then(
      ([trends, mostValuable, summary, latestPriceDate, recentlyAdded, { decks, deckCovers }]) => {
        if (!cancelled) setData({ trends, mostValuable, summary, latestPriceDate, recentlyAdded, decks, deckCovers });
      },
      (e: unknown) => console.warn('[home] load failed', e),
    );
    return () => {
      cancelled = true;
    };
  }, [db, focusTick, priceVersion]);

  return data;
}
