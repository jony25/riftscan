import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getOwnedCount } from '@/db/repositories/collection.repo';

/** Copies of a card the user owns; call `refresh` after adding. */
export function useOwnedCount(cardId: string | null) {
  const db = useSQLiteContext();
  const [result, setResult] = useState<{ cardId: string; owned: number } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!cardId) return;
    let cancelled = false;
    getOwnedCount(db, cardId).then(
      (owned) => !cancelled && setResult({ cardId, owned }),
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [db, cardId, version]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  // While a new card's data loads, don't show the previous card's.
  const owned = cardId && result?.cardId === cardId ? result.owned : null;
  return { owned, refresh };
}
