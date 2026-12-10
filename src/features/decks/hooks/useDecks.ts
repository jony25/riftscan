import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getCardsByIds } from '@/db/repositories/cards.repo';
import { listDecks } from '@/db/repositories/decks.repo';
import type { Card, DeckListItem } from '@/types/domain';

/** Deck list with cover cards. Reloads whenever the tab is focused (new deck, cards added…). */
export function useDecks() {
  const db = useSQLiteContext();
  const [decks, setDecks] = useState<DeckListItem[]>([]);
  const [covers, setCovers] = useState<Map<string, Card>>(new Map());
  const [loading, setLoading] = useState(true);
  const [focusTick, setFocusTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusTick((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    let cancelled = false;
    listDecks(db)
      .then(async (list) => {
        const cards = await getCardsByIds(
          db,
          list.flatMap((d) => (d.coverCardId ? [d.coverCardId] : [])),
        );
        if (cancelled) return;
        setDecks(list);
        setCovers(new Map(cards.map((c) => [c.id, c])));
        setLoading(false);
      })
      .catch((e: unknown) => console.warn('[decks] load failed', e));
    return () => {
      cancelled = true;
    };
  }, [db, focusTick]);

  return { decks, covers, loading };
}
