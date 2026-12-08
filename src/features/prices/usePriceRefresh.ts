import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { refreshPrices } from './refreshPrices';

export type PriceRefreshStatus = 'idle' | 'refreshing' | 'error';

interface PriceRefreshState {
  status: PriceRefreshStatus;
  /** Sube cada vez que llegan precios nuevos: las pantallas recargan al cambiar. */
  version: number;
}

// Estado global mínimo (una sola descarga a la vez, compartida por todas las pantallas).
let state: PriceRefreshState = { status: 'idle', version: 0 };
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function setState(next: Partial<PriceRefreshState>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;

/**
 * Precios en línea (TCGCSV): al montarse comprueba si hay precios nuevos (como mucho cada 12 h)
 * y expone `refresh()` para forzarlo (tirar para refrescar). Sin red, falla en silencio.
 */
export function usePriceRefresh({ auto = true }: { auto?: boolean } = {}) {
  const db = useSQLiteContext();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);

  const run = useCallback(
    (force: boolean) => {
      if (inFlight) return inFlight;
      setState({ status: 'refreshing' });
      inFlight = refreshPrices(db, { force })
        .then((outcome) => {
          setState({ status: 'idle', version: outcome.kind === 'updated' ? state.version + 1 : state.version });
        })
        .catch((e: unknown) => {
          console.warn('[prices] refresh failed', e);
          setState({ status: 'error' });
        })
        .finally(() => {
          inFlight = null;
        });
      return inFlight;
    },
    [db],
  );

  useEffect(() => {
    if (auto) void run(false);
  }, [auto, run]);

  const refresh = useCallback(() => run(true), [run]);
  return { status: snapshot.status, version: snapshot.version, refresh };
}
