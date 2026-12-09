import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getDeck, getOwnedPrintingsByName } from '@/db/repositories/decks.repo';
import type { Deck } from '@/types/domain';
import { normalizeText } from '@/utils/normalize';

import { computeDeckProgress, type DeckProgress } from '../deckProgress';

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; deck: Deck; progress: DeckProgress };

/**
 * A deck with what you own and what's missing. Reloads on focus, so cards added from the
 * card page or the scanner show up when you come back, and on `reload()` (quick add).
 */
export function useDeck(id: number) {
  const db = useSQLiteContext();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [focusTick, setFocusTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusTick((n) => n + 1);
    }, []),
  );

  useEffect(() => {
    let cancelled = false;
    getDeck(db, id)
      .then(async (loaded) => {
        if (!loaded) {
          if (!cancelled) setState({ status: 'missing' });
          return;
        }
        const names = loaded.entries.flatMap((e) => (e.card ? [normalizeText(e.card.name)] : []));
        const owned = await getOwnedPrintingsByName(db, names);
        if (!cancelled) {
          setState({ status: 'ready', deck: loaded.deck, progress: computeDeckProgress(loaded.entries, owned) });
        }
      })
      .catch((e: unknown) => console.warn('[deck] load failed', e));
    return () => {
      cancelled = true;
    };
  }, [db, id, focusTick]);

  const reload = useCallback(() => setFocusTick((n) => n + 1), []);
  return { state, reload };
}
