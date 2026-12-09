import type { CardMatchEntry, ScanMethod } from '@/types/domain';
import { makeCardId, padCollectorNumber } from '@/utils/normalize';
import { maxSimilarity, similarity } from '@/utils/levenshtein';

import type { ParsedCardText } from '../ocr/parseCardText';
import { hammingDistanceBits, isValidPHash, pHashBits, type PHashBits } from '../phash/phash';

export interface MatchResult {
  cardId: string;
  method: Extract<ScanMethod, 'ocr_code' | 'ocr_name' | 'phash'>;
  confidence: number;
}

export const NAME_SIMILARITY_THRESHOLD = 0.8;
/** Maximum Hamming distance (out of 64 bits) to accept a pHash match. */
export const PHASH_MAX_DISTANCE = 10;
/** A different card this close to the best pHash match (in bits) makes it ambiguous. */
const PHASH_MIN_MARGIN = 3;
/** Confidence of an ambiguous pHash match: below the scanner's 0.6, so it asks "Is this the card?". */
const PHASH_AMBIGUOUS_CONFIDENCE = 0.55;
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

/** Smallest distance from any of the photo's hashes (one per card placement) to `artPhash`. */
function minDistance(hashes: readonly PHashBits[], artPhash: string): number {
  const art = pHashBits(artPhash);
  let min = 64;
  for (const h of hashes) min = Math.min(min, hammingDistanceBits(h, art));
  return min;
}

/**
 * Match by artwork pHash: the closest card within distance ≤ 10. Confidence = 1 − d/64.
 * `hashes` are the photo's hashes at several card placements; the closest one counts.
 * If another card (with a different name: reprints share the art) is almost as close,
 * the confidence drops below the scanner's threshold so the user confirms the card.
 */
export function matchByPHash(hashes: string | readonly string[], index: readonly CardMatchEntry[]): MatchResult | null {
  const list = (typeof hashes === 'string' ? [hashes] : hashes).filter(isValidPHash).map(pHashBits);
  if (list.length === 0) return null;
  const scored: { entry: CardMatchEntry; distance: number }[] = [];
  for (const entry of index) {
    if (isValidPHash(entry.artPhash)) scored.push({ entry, distance: minDistance(list, entry.artPhash) });
  }
  scored.sort((a, b) => a.distance - b.distance || (a.entry.id < b.entry.id ? -1 : 1));
  const best = scored[0];
  if (!best || best.distance > PHASH_MAX_DISTANCE) return null;
  const rival = scored.find((s) => s.entry.nameNormalized !== best.entry.nameNormalized);
  let confidence = 1 - best.distance / 64;
  if (rival && rival.distance - best.distance < PHASH_MIN_MARGIN) {
    confidence = Math.min(confidence, PHASH_AMBIGUOUS_CONFIDENCE);
  }
  return { cardId: best.entry.id, method: 'phash', confidence };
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
  artHashes: readonly string[] = [],
  limit = 3,
): string[] {
  const photo = artHashes.filter(isValidPHash).map(pHashBits);
  const scores = new Map<string, number>();
  const bump = (id: string, score: number) => scores.set(id, Math.max(scores.get(id) ?? 0, score));

  for (const entry of index) {
    for (const name of parsed.nameCandidates) {
      if (maxSimilarity(name, entry.nameNormalized) < CANDIDATE_MIN_SIMILARITY) continue;
      const s = similarity(name, entry.nameNormalized);
      if (s >= CANDIDATE_MIN_SIMILARITY) bump(entry.id, s);
    }
    if (photo.length > 0 && isValidPHash(entry.artPhash)) {
      const d = minDistance(photo, entry.artPhash);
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
