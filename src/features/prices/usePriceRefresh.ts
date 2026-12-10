import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { refreshPrices } from './refreshPrices';

export type PriceRefreshStatus = 'idle' | 'refreshing' | 'error';

interface PriceRefreshState {
  status: PriceRefreshStatus;
  /** Bumps whenever new prices arrive: screens reload when it changes. */
  version: number;
}

// Minimal global state (one download at a time, shared by every screen).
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
 * Online prices (TCGCSV): checks for new prices on mount and whenever the app comes back to the
 * foreground (`refreshPrices` decides whether a request is due), and exposes `refresh()` to force
 * it (pull to refresh). Fails silently offline.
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
    if (!auto) return;
    void run(false);
    // The app can stay open in the background for days: check again when it comes back.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void run(false);
    });
    return () => sub.remove();
  }, [auto, run]);

  const refresh = useCallback(() => run(true), [run]);
  return { status: snapshot.status, version: snapshot.version, refresh };
}
