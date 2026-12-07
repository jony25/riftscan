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
  type MatchResult,
} from '../matching/matchCard';
import { parseCardText, type ParsedCardText } from '../ocr/parseCardText';
import { Stabilizer } from '../stabilizer';

export type ScanStatus = 'loading' | 'searching' | 'detecting' | 'locked';

export interface ScanHit {
  card: Card;
  match: MatchResult | { cardId: string; method: 'manual'; confidence: number };
  /** < 0.6: la UI pregunta «¿Es esta carta?» con `candidates`. */
  lowConfidence: boolean;
  /** Hasta 3 cartas probables (la primera es `card`). Vacío si la confianza es alta. */
  candidates: Card[];
}

export interface CaptureInput {
  /** Texto OCR de la foto ('' si no hubo). */
  text: string;
  /** pHash de la ilustración, o null si no se calculó. */
  artHash: string | null;
}

/** Intervalo mínimo entre lecturas procesadas en el hilo JS (≈ 5 por segundo). */
const MIN_INTERVAL_MS = 200;
export const LOW_CONFIDENCE = 0.6;

/**
 * Orquesta el reconocimiento en el hilo JS:
 * texto OCR → parseCardText → matchCard → Stabilizer → bloqueo + háptica + historial.
 * La captura (manual o automática por pHash) combina OCR + pHash y gana la mayor confianza.
 */
export function useCardScanner() {
  const db = useSQLiteContext();
  const indexRef = useRef<CardMatchEntry[] | null>(null);
  const stabilizer = useRef(new Stabilizer());
  const lastProcessed = useRef(0);
  const locked = useRef(false);

  const [status, setStatus] = useState<ScanStatus>('loading');
  const [progress, setProgress] = useState(0);
  const [hit, setHit] = useState<ScanHit | null>(null);
  const [hasArtHashes, setHasArtHashes] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMatchIndex(db).then((index) => {
      if (cancelled) return;
      indexRef.current = index;
      setHasArtHashes(indexHasArtHashes(index));
      setStatus('searching');
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const lock = useCallback(
    async (match: MatchResult, rawText: string, parsed: ParsedCardText, artHash: string | null) => {
      locked.current = true;
      const card = await getCardById(db, match.cardId);
      if (!card) {
        locked.current = false;
        return;
      }
      const lowConfidence = match.confidence < LOW_CONFIDENCE;
      let candidates: Card[] = [];
      if (lowConfidence && indexRef.current) {
        const ids = rankCandidates(parsed, indexRef.current, card.id, artHash);
        candidates = await getCardsByIds(db, ids);
      }
      setStatus('locked');
      setProgress(1);
      setHit({ card, match, lowConfidence, candidates });
      Haptics.notificationAsync(
        lowConfidence ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
      recordScan(db, { cardId: card.id, method: match.method, confidence: match.confidence, rawText }).catch(
        () => {},
      );
    },
    [db],
  );

  /** Lecturas continuas del frame output. Debe ser estable: la usa un worklet. */
  const onLiveText = useCallback(
    (text: string) => {
      const index = indexRef.current;
      if (!index || locked.current) return;
      const now = Date.now();
      if (now - lastProcessed.current < MIN_INTERVAL_MS) return;
      lastProcessed.current = now;

      const parsed = parseCardText(text);
      const match = matchCard(parsed, index);
      const confirmed = stabilizer.current.push(match?.cardId ?? null);
      const p = stabilizer.current.progress();
      setProgress(p);
      setStatus(p > 0 ? 'detecting' : 'searching');
      if (confirmed && match) void lock(match, text, parsed, null);
    },
    [lock],
  );

  /** Captura (foto): una sola lectura OCR + pHash, sin estabilizador. Devuelve si hubo match. */
  const onCapture = useCallback(
    async ({ text, artHash }: CaptureInput): Promise<boolean> => {
      const index = indexRef.current;
      if (!index || locked.current) return false;
      const parsed = parseCardText(text);
      const match = combineMatches(matchCard(parsed, index), artHash ? matchByPHash(artHash, index) : null);
      if (!match) return false;
      await lock(match, text, parsed, artHash);
      return true;
    },
    [lock],
  );

  /** El usuario elige otra carta en «¿Es esta carta?». */
  const chooseCard = useCallback(
    (card: Card) => {
      setHit({ card, match: { cardId: card.id, method: 'manual', confidence: 1 }, lowConfidence: false, candidates: [] });
      recordScan(db, { cardId: card.id, method: 'manual', confidence: 1 }).catch(() => {});
    },
    [db],
  );

  const reset = useCallback(() => {
    stabilizer.current.reset();
    locked.current = false;
    setHit(null);
    setProgress(0);
    setStatus(indexRef.current ? 'searching' : 'loading');
  }, []);

  /** ¿Está el escáner bloqueado en un resultado? (lectura síncrona para callbacks). */
  const isLocked = useCallback(() => locked.current, []);

  return { status, progress, hit, hasArtHashes, onLiveText, onCapture, chooseCard, reset, isLocked };
}
