import type { Domain } from '@/types/domain';

/**
 * Chunks of Riftcodex rules text, which embeds icons like `:rb_energy_1:`,
 * `:rb_rune_fury:`, `:rb_might:` or `:rb_exhaust:` and keywords like `[Accelerate]` or `[Assault 2]`.
 * `[>]` right after a keyword (`[Empowered][>]`) is the arrow-shaped end of its printed tag.
 */
export type RulesSegment =
  | { kind: 'text'; text: string }
  | { kind: 'keyword'; text: string; arrow?: true }
  | { kind: 'energy'; value: number }
  /** Rune of a domain; `null` = any domain (`rb_rune_rainbow`). */
  | { kind: 'rune'; domain: Domain | null }
  | { kind: 'might' }
  | { kind: 'exhaust' };

const RUNE_DOMAINS: Record<string, Domain | null> = {
  fury: 'Fury',
  calm: 'Calm',
  mind: 'Mind',
  body: 'Body',
  chaos: 'Chaos',
  order: 'Order',
  rainbow: null,
};

const TOKEN_RE = /:rb_([a-z]+)(?:_([a-z0-9]+))?:|\[([A-Za-z][A-Za-z0-9' -]*)\]|\[>>?\]/g;

function tokenToSegment(name: string, arg: string | undefined): RulesSegment | null {
  if (name === 'energy' && arg != null && /^\d+$/.test(arg)) return { kind: 'energy', value: Number(arg) };
  if (name === 'rune' && arg != null && arg in RUNE_DOMAINS) return { kind: 'rune', domain: RUNE_DOMAINS[arg] };
  if (name === 'might' && arg == null) return { kind: 'might' };
  if (name === 'exhaust' && arg == null) return { kind: 'exhaust' };
  return null;
}

/**
 * Riot's own rules text glyphs, the ones the official card gallery draws (SVG). The app loads them
 * at runtime like the card art: the repo carries no official images.
 */
const GLYPH_BASE = 'https://assetcdn.rgpub.io/public/live/riot-shared/player-experiences/riot-glyphs/rb/latest';
/** Riot publishes `energy_0` … `energy_12`. */
const MAX_ENERGY_GLYPH = 12;

/** URL of the official glyph for an icon chunk; `null` for text, keywords and energy without a glyph. */
export function rulesIconUrl(seg: RulesSegment): string | null {
  switch (seg.kind) {
    case 'energy':
      return Number.isInteger(seg.value) && seg.value >= 0 && seg.value <= MAX_ENERGY_GLYPH
        ? `${GLYPH_BASE}/energy_${seg.value}.svg`
        : null;
    case 'rune':
      return `${GLYPH_BASE}/rune_${seg.domain ? seg.domain.toLowerCase() : 'rainbow'}.svg`;
    case 'might':
      return `${GLYPH_BASE}/might.svg`;
    case 'exhaust':
      return `${GLYPH_BASE}/exhaust.svg`;
    default:
      return null;
  }
}

/** Every official glyph, to cache them all the first time rules text is shown (then they work offline). */
export const RULES_ICON_URLS: readonly string[] = [
  ...Array.from({ length: MAX_ENERGY_GLYPH + 1 }, (_, value) => ({ kind: 'energy' as const, value })),
  ...Object.values(RUNE_DOMAINS).map((domain) => ({ kind: 'rune' as const, domain })),
  { kind: 'might' as const },
  { kind: 'exhaust' as const },
].map((seg) => rulesIconUrl(seg) ?? '');

/** Splits rules text into chunks. An unknown icon is left as text. */
export function parseRulesText(text: string): RulesSegment[] {
  const out: RulesSegment[] = [];
  const pushText = (t: string) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last?.kind === 'text') last.text += t;
    else out.push({ kind: 'text', text: t });
  };

  let cursor = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const start = m.index ?? 0;
    pushText(text.slice(cursor, start));
    cursor = start + m[0].length;
    if (m[3] != null) {
      out.push({ kind: 'keyword', text: m[3] });
      continue;
    }
    if (m[0].startsWith('[>')) {
      const last = out[out.length - 1];
      if (last?.kind === 'keyword') last.arrow = true;
      else pushText('▸');
      continue;
    }
    const seg = tokenToSegment(m[1], m[2]);
    if (seg) out.push(seg);
    else pushText(m[0]);
  }
  pushText(text.slice(cursor));
  return out;
}
