import { normalizeText, padCollectorNumber } from '@/utils/normalize';

export interface ParsedCardText {
  /** Detected collector code, e.g. { setCode: 'AWK', number: '007' }. */
  code: { setCode: string; number: string } | null;
  /** Candidate name lines, normalized, in reading order. */
  nameCandidates: string[];
}

/**
 * Printed format: "OGN · 007/298", "OGN-7/298", "sfd 089a / 221", "UNL 229* / 219" (signed).
 * The asterisk on signed cards may be read as ★/☆ and is normalized to '*'.
 * ML Kit often confuses O↔0, I/l↔1 and S↔5 in the numeric part: fixed before validating.
 */
const CODE_RE = /\b([a-z]{3})\s*[-·•.:]?\s*([0-9oils]{1,3})([a-z]?[*★☆]?)\s*\/\s*([0-9oils]{1,3})\b/i;

/** Runes print no total: "VEN • R05a • EN", "SFD · R06". The separator is required so words don't match. */
const RUNE_CODE_RE = /\b([a-z]{3})\s*[-·•.:]\s*r\s?([0-9oils]{2})([a-z]?)\b/i;

const isCodeLine = (line: string) => CODE_RE.test(line) || RUNE_CODE_RE.test(line);

const DIGIT_FIXES: Record<string, string> = { o: '0', i: '1', l: '1', s: '5' };

function fixDigits(value: string): string {
  return value.toLowerCase().replace(/[oils]/g, (ch) => DIGIT_FIXES[ch] ?? ch);
}

/** Common type/trait words that are never the card name. */
const NOISE = new Set(['unit', 'spell', 'gear', 'rune', 'legend', 'battlefield', 'champion', 'signature']);

const MAX_NAME_LENGTH = 40;
/** Only the first text lines: the name is at the top; the rest is rules text. */
const MAX_TEXT_LINES = 4;
const MAX_NAME_CANDIDATES = 6;

export function parseCardText(raw: string): ParsedCardText {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let code: ParsedCardText['code'] = null;
  for (const line of lines) {
    const m = CODE_RE.exec(line);
    if (!m) continue;
    const number = fixDigits(m[2]);
    const total = fixDigits(m[4]);
    if (/^\d+$/.test(number) && /^\d+$/.test(total) && Number(total) > 0) {
      code = {
        setCode: m[1].toUpperCase(),
        number: padCollectorNumber(number + m[3].toLowerCase().replace(/[★☆]/, '*')),
      };
      break;
    }
  }
  if (!code) {
    for (const line of lines) {
      const m = RUNE_CODE_RE.exec(line);
      const digits = m ? fixDigits(m[2]) : '';
      if (!m || !/^\d{2}$/.test(digits)) continue;
      code = { setCode: m[1].toUpperCase(), number: `r${digits}${m[3].toLowerCase()}` };
      break;
    }
  }

  // Lines with letters that could be part of the name (in reading order).
  const textLines: string[] = [];
  for (const line of lines) {
    if (isCodeLine(line)) continue;
    const norm = normalizeText(line);
    if (norm.length < 2 || norm.length > MAX_NAME_LENGTH || !/[a-z]{2}/.test(norm) || NOISE.has(norm)) continue;
    textLines.push(norm);
    if (textLines.length >= MAX_TEXT_LINES) break;
  }

  const nameCandidates: string[] = [];
  const add = (name: string) => {
    if (name.length >= 3 && name.length <= MAX_NAME_LENGTH && !nameCandidates.includes(name)) nameCandidates.push(name);
  };
  for (let i = 0; i < textLines.length; i++) {
    add(textLines[i]);
    // Champions: big "VI" with "Piltover Enforcer" below → "vi piltover enforcer".
    if (i + 1 < textLines.length) add(`${textLines[i]} ${textLines[i + 1]}`);
    if (nameCandidates.length >= MAX_NAME_CANDIDATES) break;
  }

  return { code, nameCandidates: nameCandidates.slice(0, MAX_NAME_CANDIDATES) };
}
