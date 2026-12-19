/**
 * Riot's Riftbound content API (riftbound-content-v1) as the source of the official rules text,
 * rarity and costs of the printings it lists. Only those fields: in the API's current beta the type
 * is wrong or empty for some Radiance cards (like the gallery it seems to come from), the artist is
 * an id ('sixmorevodka'), tokens and signature spells carry other names and there are no usable
 * images, so the rest still comes from the other sources.
 *
 * The key is personal to the project: it's read from RIOT_API_KEY or `.env.local` (gitignored) and
 * never goes into the app. Without a key the import goes on with the other sources.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ROOT } from './seedFile.mjs';

export const RIOT_CONTENT_URL = 'https://americas.api.riotgames.com/riftbound/content/v1/contents';

/** The API key from the environment or `.env.local`; null if there is none. */
export function riotApiKey() {
  if (process.env.RIOT_API_KEY?.trim()) return process.env.RIOT_API_KEY.trim();
  const file = join(ROOT, '.env.local');
  if (!existsSync(file)) return null;
  const m = /^\s*RIOT_API_KEY\s*=\s*"?([^"\r\n]+?)"?\s*$/m.exec(readFileSync(file, 'utf8'));
  return m ? m[1].trim() : null;
}

/** Every card of the content API, validated: throws if the response no longer has the shape this reads. */
export async function fetchRiotCards(key) {
  const res = await fetch(RIOT_CONTENT_URL, { headers: { 'X-Riot-Token': key, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Riot content API → HTTP ${res.status}`);
  const body = await res.json();
  const sets = body?.data?.sets;
  if (!Array.isArray(sets)) throw new Error('Riot content API: no data.sets in the response');
  const cards = sets.flatMap((s) => (Array.isArray(s.cards) ? s.cards : []));
  const bad = cards.filter((c) => typeof c?.id !== 'string' || typeof c.stats !== 'object' || c.stats === null);
  if (!cards.length || bad.length)
    throw new Error(`Riot content API: ${bad.length} of ${cards.length} cards unreadable`);
  return { version: String(body.data.version ?? body.metadata?.version ?? '?'), cards };
}

/** 'OGN-166a/298' → 'OGN-166a', 'RAD-R05' → 'RAD-r05', 'OGN-310*\/298' → 'OGN-310*': the id of the catalog card. */
export function riotCardId(id) {
  const m = /^([A-Z]+)-([A-Za-z]*\d+[a-z]?\*?)(?:\/\d+)?$/.exec(id);
  return m ? `${m[1]}-${m[2].replace(/^[A-Z]+/, (p) => p.toLowerCase())}` : null;
}

const DOMAIN_LETTERS = { R: 'fury', G: 'calm', B: 'mind', O: 'body', P: 'chaos', Y: 'order' };

/**
 * The API's rules text symbols → the app's icon tokens: `[2]` energy, `[A]` a rune of any domain,
 * `[C]` a rune of the card's domain (any domain on dual-domain cards, as printed), `[R]`/`[G]`/…
 * a rune of that domain, `[S]`/`[M]` might, `[T]`/`[E]` exhaust; '* ' and '- ' list items → '• '.
 * Keywords (`[Ganking]`, `[Add]`, `[>]`) stay as they are. Null without text, undefined if a symbol is unknown.
 */
export function riotRulesText(card) {
  // Basic runes say '[NO TEXT]'.
  const text = [card.description, card.effect]
    .filter((t) => typeof t === 'string' && t.trim() && t.trim() !== '[NO TEXT]')
    .join('\n');
  if (!text) return null;
  const domains = Array.isArray(card.domainIds) ? card.domainIds : [];
  const own = domains.length === 1 && Object.values(DOMAIN_LETTERS).includes(domains[0]) ? domains[0] : 'rainbow';
  let unknown = false;
  const converted = text.replace(/\[([A-Z0-9]{1,3})\]/g, (whole, sym) => {
    if (/^\d+$/.test(sym)) return `:rb_energy_${Number(sym)}:`;
    if (sym === 'A') return ':rb_rune_rainbow:';
    if (sym === 'C') return `:rb_rune_${own}:`;
    if (DOMAIN_LETTERS[sym]) return `:rb_rune_${DOMAIN_LETTERS[sym]}:`;
    if (sym === 'S' || sym === 'M') return ':rb_might:';
    if (sym === 'T' || sym === 'E') return ':rb_exhaust:';
    if (sym === 'ADD') return '[Add]';
    unknown = true;
    return whole;
  });
  if (unknown) return undefined;
  const lines = converted
    .split('\n')
    .map((line) =>
      line
        .replace(/^[*-]\s+/, '• ')
        .replace(/[ \t]+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
  return lines.length ? lines.join('\n') : null;
}

const capitalize = (s) => (typeof s === 'string' && s ? s[0].toUpperCase() + s.slice(1) : null);

/**
 * Takes the official rules text, rarity and costs from the API for the catalog cards it lists
 * (promo sets keep Promo). Returns how many cards changed, per field, and what it couldn't read.
 */
export function applyRiotContent(cards, riotCards, { rarities, promoSets }) {
  const byId = new Map();
  for (const rc of riotCards) {
    const id = riotCardId(rc.id);
    if (id) byId.set(id, rc);
  }
  const changed = { rulesText: 0, rarity: 0, energyCost: 0, powerCost: 0 };
  const unreadable = [];
  let matched = 0;
  for (const card of cards) {
    if (promoSets.has(card.setCode)) continue;
    const rc = byId.get(`${card.setCode}-${card.collectorNumber}`);
    if (!rc) continue;
    matched++;
    const set = (field, value) => {
      if (value === undefined || card[field] === value) return;
      card[field] = value;
      changed[field]++;
    };
    const rules = riotRulesText(rc);
    if (rules === undefined) unreadable.push(`${rc.id}: rules text`);
    else if (rules) set('rulesText', rules);
    const rarity = capitalize(rc.rarityId);
    if (rarities.includes(rarity)) set('rarity', rarity);
    if (Number.isInteger(rc.stats.energy)) set('energyCost', rc.stats.energy);
    if (typeof rc.stats.power === 'string') {
      const runes = rc.stats.power.replace(/\s+/g, '');
      set('powerCost', runes ? runes.length : null);
    }
  }
  return { matched, changed, unreadable };
}
