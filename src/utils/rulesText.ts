import type { Domain } from '@/types/domain';

/**
 * Trozos del texto de reglas de Riftcodex, que incrusta iconos como `:rb_energy_1:`,
 * `:rb_rune_fury:`, `:rb_might:` o `:rb_exhaust:` y palabras clave como `[Accelerate]`.
 */
export type RulesSegment =
  | { kind: 'text'; text: string }
  | { kind: 'keyword'; text: string }
  | { kind: 'energy'; value: number }
  /** Runa de un dominio; `null` = cualquier dominio (`rb_rune_rainbow`). */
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

const TOKEN_RE = /:rb_([a-z]+)(?:_([a-z0-9]+))?:|\[([A-Za-z][A-Za-z ]*)\]/g;

function tokenToSegment(name: string, arg: string | undefined): RulesSegment | null {
  if (name === 'energy' && arg != null && /^\d+$/.test(arg)) return { kind: 'energy', value: Number(arg) };
  if (name === 'rune' && arg != null && arg in RUNE_DOMAINS) return { kind: 'rune', domain: RUNE_DOMAINS[arg] };
  if (name === 'might' && arg == null) return { kind: 'might' };
  if (name === 'exhaust' && arg == null) return { kind: 'exhaust' };
  return null;
}

/** Divide el texto de reglas en trozos. Un icono desconocido se deja como texto. */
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
    const seg = tokenToSegment(m[1], m[2]);
    if (seg) out.push(seg);
    else pushText(m[0]);
  }
  pushText(text.slice(cursor));
  return out;
}
