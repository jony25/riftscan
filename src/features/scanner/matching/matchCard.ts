import type { CardMatchEntry, ScanMethod } from '@/types/domain';
import { makeCardId, padCollectorNumber } from '@/utils/normalize';
import { maxSimilarity, similarity } from '@/utils/levenshtein';

import type { ParsedCardText } from '../ocr/parseCardText';
import { hammingDistance, isValidPHash } from '../phash/phash';

export interface MatchResult {
  cardId: string;
  method: Extract<ScanMethod, 'ocr_code' | 'ocr_name' | 'phash'>;
  confidence: number;
}

export const NAME_SIMILARITY_THRESHOLD = 0.8;
/** Maximum Hamming distance (out of 64 bits) to accept a pHash match. */
export const PHASH_MAX_DISTANCE = 10;
const CODE_CONFIDENCE = 0.95;
const NAME_CONFIDENCE_FACTOR = 0.9;
/** Minimum similarity to offer a card as a candidate in "Is this the card?". */
const CANDIDATE_MIN_SIMILARITY = 0.5;

/**
 * Resolves OCR text against the catalog index.
 * 1. Exact collector code (most reliable).
 * 2. Name with similarity ≥ 0.8. If several cards share a name (reprints),
 *    picks the lowest number and lowers the confidence so the UI asks for confirmation.
 */
export function matchCard(parsed: ParsedCardText, index: readonly CardMatchEntry[]): MatchResult | null {
  if (parsed.code) {
    const id = makeCardId(parsed.code.setCode, parsed.code.number);
    if (index.some((c) => c.id === id)) {
      return { cardId: id, method: 'ocr_code', confidence: CODE_CONFIDENCE };
    }
  }

  let best: { entry: CardMatchEntry; score: number } | null = null;
  let tiedNames = 0;
  for (const candidate of parsed.nameCandidates) {
    for (const entry of index) {
      if (maxSimilarity(candidate, entry.nameNormalized) < NAME_SIMILARITY_THRESHOLD) continue;
      const score = similarity(candidate, entry.nameNormalized);
      if (score < NAME_SIMILARITY_THRESHOLD) continue;
      if (!best || score > best.score) {
        best = { entry, score };
        tiedNames = 1;
      } else if (score === best.score && entry.nameNormalized === best.entry.nameNormalized) {
        tiedNames++;
        if (entry.id < best.entry.id) best = { entry, score };
      }
    }
  }
  if (!best) return null;

  const ambiguityPenalty = tiedNames > 1 ? 0.7 : 1;
  return {
    cardId: best.entry.id,
    method: 'ocr_name',
    confidence: best.score * NAME_CONFIDENCE_FACTOR * ambiguityPenalty,
  };
}

/** Match by artwork pHash: the closest card within distance ≤ 10. Confidence = 1 − d/64. */
export function matchByPHash(hash: string, index: readonly CardMatchEntry[]): MatchResult | null {
  let best: { id: string; distance: number } | null = null;
  for (const entry of index) {
    if (!isValidPHash(entry.artPhash)) continue;
    const distance = hammingDistance(hash, entry.artPhash);
    if (!best || distance < best.distance || (distance === best.distance && entry.id < best.id)) {
      best = { id: entry.id, distance };
    }
  }
  if (!best || best.distance > PHASH_MAX_DISTANCE) return null;
  return { cardId: best.id, method: 'phash', confidence: 1 - best.distance / 64 };
}

/** If OCR and pHash disagree, the higher confidence wins. */
export function combineMatches(...matches: (MatchResult | null)[]): MatchResult | null {
  let best: MatchResult | null = null;
  for (const m of matches) {
    if (m && (!best || m.confidence > best.confidence)) best = m;
  }
  return best;
}

/** Is there any art_phash in the catalog? If not, the pHash fallback is pointless. */
export function indexHasArtHashes(index: readonly CardMatchEntry[]): boolean {
  return index.some((e) => isValidPHash(e.artPhash));
}

/**
 * The `limit` most likely cards for the "Is this the card?" prompt.
 * Always puts `primaryId` (the chosen match) first; the rest by name similarity
 * and pHash closeness, without repeats.
 */
export function rankCandidates(
  parsed: ParsedCardText,
  index: readonly CardMatchEntry[],
  primaryId: string,
  artHash: string | null = null,
  limit = 3,
): string[] {
  const scores = new Map<string, number>();
  const bump = (id: string, score: number) => scores.set(id, Math.max(scores.get(id) ?? 0, score));

  for (const entry of index) {
    for (const name of parsed.nameCandidates) {
      if (maxSimilarity(name, entry.nameNormalized) < CANDIDATE_MIN_SIMILARITY) continue;
      const s = similarity(name, entry.nameNormalized);
      if (s >= CANDIDATE_MIN_SIMILARITY) bump(entry.id, s);
    }
    if (artHash && isValidPHash(entry.artPhash)) {
      const d = hammingDistance(artHash, entry.artPhash);
      if (d <= PHASH_MAX_DISTANCE * 2) bump(entry.id, 1 - d / 64);
    }
  }
  // Same number in another set (OCR usually reads the number right and the set wrong).
  if (parsed.code) {
    const number = padCollectorNumber(parsed.code.number);
    for (const entry of index) {
      if (entry.collectorNumber === number) bump(entry.id, 0.55);
    }
  }
  scores.delete(primaryId);
  const rest = [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([id]) => id);
  return [primaryId, ...rest].slice(0, limit);
}
