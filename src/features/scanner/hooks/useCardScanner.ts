import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getCardById, getCardsByIds, getMatchIndex } from '@/db/repositories/cards.repo';
import { recordScan } from '@/db/repositories/scans.repo';
import type { Card, CardMatchEntry } from '@/types/domain';

import {
  combineMatches,
  indexHasArtHashes,
  matchByPHash,
  matchCard,
  rankCandidates,
  resolvePrintingByArt,
  type MatchResult,
} from '../matching/matchCard';
import { parseCardText, type ParsedCardText } from '../ocr/parseCardText';
import { Stabilizer } from '../stabilizer';

export type ScanStatus = 'loading' | 'searching' | 'detecting' | 'locked';

export interface ScanHit {
  card: Card;
  match: MatchResult | { cardId: string; method: 'manual'; confidence: number };
  /** < 0.6: the UI asks "Is this the card?" with `candidates`. */
  lowConfidence: boolean;
  /** Up to 3 likely cards (the first one is `card`). Empty when confidence is high. */
  candidates: Card[];
}

export interface CaptureInput {
  /** OCR text of the photo ('' if none). */
  text: string;
  /** Artwork pHashes of the photo (one per card placement), empty if not computed. */
  artHashes: string[];
}

/** Minimum interval between readings processed on the JS thread (≈ 5 per second). */
const MIN_INTERVAL_MS = 200;
export const LOW_CONFIDENCE = 0.6;
/** The automatic pHash photo only runs if the live OCR saw text this recently. */
const RECENT_TEXT_MS = 2000;
/**
 * A name shared by several printings waits this long for an artwork capture to pick
 * the printing (the automatic one runs every 1.5 s) before asking with the name alone.
 */
const AMBIGUOUS_WAIT_MS = 4000;

/**
 * Orchestrates recognition on the JS thread:
 * OCR text → parseCardText → matchCard → Stabilizer → lock + haptics + history.
 * A capture (manual, or automatic for pHash) combines OCR + pHash and the higher confidence wins.
 */
export function useCardScanner() {
  const db = useSQLiteContext();
  const indexRef = useRef<CardMatchEntry[] | null>(null);
  const stabilizer = useRef(new Stabilizer());
  const lastProcessed = useRef(0);
  const locked = useRef(false);
  const lastTextAt = useRef(0);
  const artHashesRef = useRef(false);
  const ambiguousSince = useRef<number | null>(null);

  const [status, setStatus] = useState<ScanStatus>('loading');
  const [progress, setProgress] = useState(0);
  const [hit, setHit] = useState<ScanHit | null>(null);
  const [hasArtHashes, setHasArtHashes] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMatchIndex(db).then((index) => {
      if (cancelled) return;
      indexRef.current = index;
      artHashesRef.current = indexHasArtHashes(index);
      setHasArtHashes(artHashesRef.current);
      setStatus('searching');
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const lock = useCallback(
    async (match: MatchResult, rawText: string, parsed: ParsedCardText, artHashes: string[]) => {
      locked.current = true;
      const card = await getCardById(db, match.cardId);
      if (!card) {
        locked.current = false;
        return;
      }
      const lowConfidence = match.confidence < LOW_CONFIDENCE;
      let candidates: Card[] = [];
      if (lowConfidence && indexRef.current) {
        const ids = rankCandidates(parsed, indexRef.current, card.id, artHashes);
        candidates = await getCardsByIds(db, ids);
      }
      setStatus('locked');
      setProgress(1);
      setHit({ card, match, lowConfidence, candidates });
      Haptics.notificationAsync(
        lowConfidence ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      recordScan(db, { cardId: card.id, method: match.method, confidence: match.confidence, rawText }).catch(() => {});
    },
    [db],
  );

  /** Continuous readings from the frame output. Must be stable: a worklet uses it. */
  const onLiveText = useCallback(
    (text: string) => {
      const index = indexRef.current;
      if (!index || locked.current) return;
      const now = Date.now();
      lastTextAt.current = now;
      if (now - lastProcessed.current < MIN_INTERVAL_MS) return;
      lastProcessed.current = now;

      const parsed = parseCardText(text);
      const match = matchCard(parsed, index);
      const confirmed = stabilizer.current.push(match?.cardId ?? null);
      const p = stabilizer.current.progress();
      setProgress(p);
      setStatus(p > 0 ? 'detecting' : 'searching');
      if (!confirmed || !match) return;
      // Reprints and alternate arts: let the artwork capture pick the printing first.
      if (match.ambiguous && artHashesRef.current) {
        ambiguousSince.current ??= now;
        if (now - ambiguousSince.current < AMBIGUOUS_WAIT_MS) return;
      }
      void lock(match, text, parsed, []);
    },
    [lock],
  );

  /** Capture (photo): a single OCR + pHash reading, no stabilizer. Returns whether it matched. */
  const onCapture = useCallback(
    async ({ text, artHashes }: CaptureInput): Promise<boolean> => {
      const index = indexRef.current;
      if (!index || locked.current) return false;
      const parsed = parseCardText(text);
      const byName = resolvePrintingByArt(matchCard(parsed, index), index, artHashes);
      const match = combineMatches(byName, matchByPHash(artHashes, index));
      if (!match) return false;
      await lock(match, text, parsed, artHashes);
      return true;
    },
    [lock],
  );

  /** The user picks another card in "Is this the card?". */
  const chooseCard = useCallback(
    (card: Card) => {
      locked.current = true;
      setHit({
        card,
        match: { cardId: card.id, method: 'manual', confidence: 1 },
        lowConfidence: false,
        candidates: [],
      });
      recordScan(db, { cardId: card.id, method: 'manual', confidence: 1 }).catch(() => {});
    },
    [db],
  );

  const reset = useCallback(() => {
    stabilizer.current.reset();
    ambiguousSince.current = null;
    locked.current = false;
    setHit(null);
    setProgress(0);
    setStatus(indexRef.current ? 'searching' : 'loading');
  }, []);

  /** Is the scanner locked on a result? (synchronous read for callbacks). */
  const isLocked = useCallback(() => locked.current, []);

  /** Has the live OCR seen any text lately? (something card-like in front of the camera). */
  const seesText = useCallback(() => Date.now() - lastTextAt.current < RECENT_TEXT_MS, []);

  return { status, progress, hit, hasArtHashes, onLiveText, onCapture, chooseCard, reset, isLocked, seesText };
}
