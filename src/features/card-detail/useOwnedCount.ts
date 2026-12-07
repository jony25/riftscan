import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { getOwnedCount } from '@/db/repositories/collection.repo';

/** Copias que el usuario tiene de una carta; `refresh` tras añadir. */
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
  // Mientras llega el dato de una carta nueva no se muestra el de la anterior.
  const owned = cardId && result?.cardId === cardId ? result.owned : null;
  return { owned, refresh };
}
