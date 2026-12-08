import type { DeckSection } from '@/types/domain';
import { normalizeText } from '@/utils/normalize';

export interface DecklistLine {
  section: DeckSection;
  quantity: number;
  /** Card name as written, without quantity or set code ('' when the line is only a code). */
  name: string;
  /** Set code and collector number when the line names a printing ('OGN-012', '(OGN) 12'…). */
  setCode: string | null;
  collectorNumber: string | null;
  /** The original line, trimmed. */
  raw: string;
}

/** Most lists stay well below this; it keeps a bad paste from freezing the UI. */
export const MAX_DECKLIST_LINES = 400;
const MAX_QUANTITY = 99;

/** Section headers used by deckbuilders and stores, in English and Spanish (normalized). */
const SECTION_HEADERS: Record<string, DeckSection> = {
  legend: 'legend',
  legends: 'legend',
  leyenda: 'legend',
  champion: 'champion',
  champions: 'champion',
  'chosen champion': 'champion',
  campeon: 'champion',
  'campeon elegido': 'champion',
  main: 'main',
  'main deck': 'main',
  maindeck: 'main',
  deck: 'main',
  cards: 'main',
  units: 'main',
  unit: 'main',
  spells: 'main',
  spell: 'main',
  gear: 'main',
  gears: 'main',
  mazo: 'main',
  'mazo principal': 'main',
  unidades: 'main',
  hechizos: 'main',
  equipo: 'main',
  battlefield: 'battlefield',
  battlefields: 'battlefield',
  'campo de batalla': 'battlefield',
  'campos de batalla': 'battlefield',
  rune: 'rune',
  runes: 'rune',
  'rune deck': 'rune',
  runas: 'rune',
  sideboard: 'sideboard',
  side: 'sideboard',
  'side deck': 'sideboard',
  banquillo: 'sideboard',
};

/** '3 Name', '3x Name', '3 x Name', '3× Name'. */
const LEADING_QTY_RE = /^(\d{1,3})\s*[x×]?\s+(.+)$/i;
/** 'Name x3', 'Name ×3', 'Name (x3)'. */
const TRAILING_QTY_RE = /^(.+?)\s*\(?[x×]\s*(\d{1,3})\)?$/i;
/** '(OGN) 12' or '(OGN)' at the end, MTG Arena style. */
const PAREN_CODE_RE = /\s*\(([A-Z]{2,4})\)\s*(\d{1,3}[a-z]?\*?)?\s*$/;
/** 'OGN-012', 'OGN 12', '[OGN-012]', 'OGN-012/298' at the end (set code in capitals). */
const TRAILING_CODE_RE = /\s*[[(]?\b([A-Z]{2,4})\s*[-·#\s]\s*(\d{1,3}[a-z]?\*?)(?:\s*\/\s*\d{1,3})?[\])]?\s*$/;
/** A line that is only a code: 'OGN-012', 'ogn 12'. */
const CODE_ONLY_RE = /^([a-z]{2,4})\s*[-·#\s]\s*(\d{1,3}[a-z]?\*?)(?:\s*\/\s*\d{1,3})?$/i;
/** Header line: 'Main Deck (40)', 'Runes: 12', '## Battlefields'. */
const HEADER_COUNT_RE = /\s*[:(-]?\s*\d{1,3}\s*\)?\s*:?\s*$/;

function asHeader(line: string): DeckSection | null {
  const text = line.replace(/^[#/*=\-\s]+/, '').replace(/[:=\-\s]+$/, '');
  const withoutCount = text.replace(HEADER_COUNT_RE, '');
  return SECTION_HEADERS[normalizeText(withoutCount)] ?? null;
}

function isComment(line: string): boolean {
  return /^(#|\/\/|--)/.test(line);
}

/** Splits 'Name OGN-012' into the name and the printing, if there is one. */
function splitCode(text: string): { name: string; setCode: string | null; collectorNumber: string | null } {
  const paren = PAREN_CODE_RE.exec(text);
  if (paren) {
    return { name: text.slice(0, paren.index).trim(), setCode: paren[1], collectorNumber: paren[2] ?? null };
  }
  const trailing = TRAILING_CODE_RE.exec(text);
  if (trailing && trailing.index > 0) {
    return { name: text.slice(0, trailing.index).trim(), setCode: trailing[1], collectorNumber: trailing[2] };
  }
  return { name: text.trim(), setCode: null, collectorNumber: null };
}

/**
 * Parses a pasted decklist (Cardmarket, Piltover Archive, TCGplayer, plain text…):
 * one card per line as '3 Name', '3x Name' or 'Name x3', optionally followed by a printing
 * ('OGN-012', '(OGN) 12'). Section headers ('Legend', 'Main Deck (40)', 'Runes:') switch the section;
 * lines before any header go to the main deck. Blank lines and comments are ignored.
 */
export function parseDecklist(text: string): DecklistLine[] {
  const lines: DecklistLine[] = [];
  let section: DeckSection = 'main';
  for (const rawLine of text.split(/\r?\n/).slice(0, MAX_DECKLIST_LINES)) {
    const raw = rawLine.replace(/\s+/g, ' ').trim();
    if (!raw) continue;

    const header = asHeader(raw);
    if (header && !LEADING_QTY_RE.test(raw)) {
      section = header;
      continue;
    }
    if (isComment(raw)) continue;

    let quantity = 1;
    let rest = raw;
    const leading = LEADING_QTY_RE.exec(raw);
    const trailing = leading ? null : TRAILING_QTY_RE.exec(raw);
    if (leading) {
      quantity = Number(leading[1]);
      rest = leading[2];
    } else if (trailing) {
      quantity = Number(trailing[2]);
      rest = trailing[1];
    }
    if (quantity < 1) continue;
    quantity = Math.min(quantity, MAX_QUANTITY);

    const codeOnly = CODE_ONLY_RE.exec(rest.trim());
    const parts = codeOnly
      ? { name: '', setCode: codeOnly[1].toUpperCase(), collectorNumber: codeOnly[2] }
      : splitCode(rest);
    if (!parts.name && !parts.collectorNumber) continue;
    if (parts.name && !/\p{L}/u.test(parts.name)) continue;

    lines.push({ section, quantity, raw, ...parts });
  }
  return lines;
}
