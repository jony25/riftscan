import { normalizeText, padCollectorNumber } from '@/utils/normalize';

export interface ParsedCardText {
  /** Código de coleccionista detectado, p.ej. { setCode: 'AWK', number: '007' }. */
  code: { setCode: string; number: string } | null;
  /** Líneas candidatas a nombre, normalizadas, en orden de aparición. */
  nameCandidates: string[];
}

/**
 * Formato impreso: "OGN · 007/298", "OGN-7/298", "sfd 089a / 221", "UNL 229* / 219" (firmada).
 * El asterisco de las firmadas puede leerse como ★/☆ y se normaliza a '*'.
 * ML Kit confunde a menudo O↔0, I/l↔1 y S↔5 en la parte numérica: se corrige antes de validar.
 */
const CODE_RE = /\b([a-z]{3})\s*[-·•.:]?\s*([0-9oils]{1,3})([a-z]?[*★☆]?)\s*\/\s*([0-9oils]{1,3})\b/i;

const DIGIT_FIXES: Record<string, string> = { o: '0', i: '1', l: '1', s: '5' };

function fixDigits(value: string): string {
  return value.toLowerCase().replace(/[oils]/g, (ch) => DIGIT_FIXES[ch] ?? ch);
}

/** Palabras de tipo/rasgo frecuentes que nunca son el nombre de la carta. */
const NOISE = new Set(['unit', 'spell', 'gear', 'rune', 'legend', 'battlefield', 'champion', 'signature']);

const MAX_NAME_LENGTH = 40;
/** Solo las primeras líneas de texto: el nombre va arriba; el resto es texto de reglas. */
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
      code = { setCode: m[1].toUpperCase(), number: padCollectorNumber(number + m[3].toLowerCase().replace(/[★☆]/, '*')) };
      break;
    }
  }

  // Líneas con letras que podrían formar parte del nombre (en orden de aparición).
  const textLines: string[] = [];
  for (const line of lines) {
    if (CODE_RE.test(line)) continue;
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
    // Campeones: «VI» en grande y «Piltover Enforcer» debajo → «vi piltover enforcer».
    if (i + 1 < textLines.length) add(`${textLines[i]} ${textLines[i + 1]}`);
    if (nameCandidates.length >= MAX_NAME_CANDIDATES) break;
  }

  return { code, nameCandidates: nameCandidates.slice(0, MAX_NAME_CANDIDATES) };
}
