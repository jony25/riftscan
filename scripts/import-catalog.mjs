#!/usr/bin/env node
/**
 * Importa el catálogo real de Riftbound desde Riftcodex (https://api.riftcodex.com, JSON abierto, sin clave)
 * y escribe `src/db/seed/cards.seed.json` en el formato que valida `parseSeedFile`.
 *
 *   npm run catalog:import               # descarga, compara y escribe (sube catalogVersion si hay cambios)
 *   npm run catalog:import -- --dry-run  # solo informa
 *   npm run catalog:import -- --from <carpeta>   # usa páginas JSON ya descargadas (p1.json, p2.json…)
 *
 * - Conserva `artPhash` y precios del seed actual para las cartas que ya existían (mismo id).
 * - Las imágenes se referencian por URL remota: nunca se copian al repo (política de Riot).
 * - Falla (exit 1) si aparece un tipo/dominio/rareza desconocido o un id duplicado: en ese caso
 *   hay que ampliar los enums con una migración nueva antes de importar.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://api.riftcodex.com';
const PAGE_SIZE = 100;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SEED_PATH = join(ROOT, 'src/db/seed/cards.seed.json');

// Mantener en sincronía con src/types/domain.ts y los CHECK de las migraciones.
const CARD_TYPES = ['Unit', 'Spell', 'Gear', 'Rune', 'Legend', 'Battlefield'];
const DOMAINS = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order', 'Colorless'];
const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Showcase', 'Promo'];

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const fromIdx = args.indexOf('--from');
const fromDir = fromIdx >= 0 ? args[fromIdx + 1] : null;

async function getJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'riftscan-catalog-import', Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

async function fetchAllCards() {
  if (fromDir) {
    return readdirSync(fromDir)
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => JSON.parse(readFileSync(join(fromDir, f), 'utf8')).items);
  }
  const first = await getJson(`${API}/cards?size=${PAGE_SIZE}&page=1`);
  const items = [...first.items];
  for (let page = 2; page <= first.pages; page++) {
    items.push(...(await getJson(`${API}/cards?size=${PAGE_SIZE}&page=${page}`)).items);
  }
  if (items.length !== first.total) throw new Error(`Se esperaban ${first.total} cartas y llegaron ${items.length}`);
  return items;
}

/**
 * Riftcodex a veces devuelve la misma carta dos veces: un registro antiguo (sin tcgplayer_id, a veces
 * con el nombre sin campeón: 'Matriarch of War') y otro nuevo, con el mismo riftbound_id e imagen.
 * Se descartan los antiguos si hay uno nuevo. Las variantes reales (p.ej. Metal, que reutiliza id e
 * imagen) tienen su propio tcgplayer_id y se conservan todas.
 */
function dedupe(items) {
  const groups = new Map();
  for (const item of items) {
    const key = `${item.riftbound_id}|${item.media?.image_url}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const newest = (a, b) => (String(a.metadata?.updated_on) >= String(b.metadata?.updated_on) ? a : b);
  return [...groups.values()].flatMap((group) => {
    const listed = group.filter((i) => i.tcgplayer_id);
    return listed.length ? listed : [group.reduce(newest)];
  });
}

/** 'ogn-042a-298' → { number: '042a', total: 298 }; 'unl-229*-219' → '229*'; 'sfd-t03' → 't03'; 'ven-sp4-006' → 'sp4'. */
function parseRiftboundId(id) {
  const m = /^[a-z]+-([a-z]*\d+[a-z]?\*?)(?:-(\d+))?$/i.exec(id ?? '');
  return m ? { number: m[1], total: m[2] ? Number(m[2]) : null } : null;
}

function padNumber(raw) {
  const m = /^(\d+)([a-z]?)(\*?)$/i.exec(raw);
  return m ? m[1].padStart(3, '0') + m[2].toLowerCase() + m[3] : raw;
}

const VARIANT_RE = /\s*\((Signature|Alternate Art|Overnumbered|Metal|Starter|Ultimate|Launch Exclusive|GG EZ)\)\s*$/i;

/** Quita la etiqueta de variante final: 'Vi - Piltover Enforcer (Signature)' → 'Vi - Piltover Enforcer'. */
function cleanName(name) {
  return name.replace(VARIANT_RE, '').trim();
}

/** Sufijo corto para desambiguar variantes que comparten número: 'Metal' → 'm', 'Launch Exclusive' → 'le'. */
function variantSuffix(name) {
  const m = VARIANT_RE.exec(name);
  return m ? m[1].split(/\s+/).map((w) => w[0].toLowerCase()).join('') : null;
}

const intOrNull = (v) => (Number.isInteger(v) ? v : null);
const textOrNull = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function mapCard(item, errors) {
  const parsed = parseRiftboundId(item.riftbound_id);
  const number = padNumber(parsed?.number ?? String(item.collector_number));
  const setCode = String(item.set?.set_id ?? '').toUpperCase();
  const ref = `${setCode}-${number} (${item.riftbound_id})`;
  const { type, rarity, domain = [] } = item.classification ?? {};

  if (!CARD_TYPES.includes(type)) errors.push(`${ref}: tipo desconocido '${type}'`);
  if (!RARITIES.includes(rarity)) errors.push(`${ref}: rareza desconocida '${rarity}'`);
  if (domain.length < 1 || domain.length > 2 || domain.some((d) => !DOMAINS.includes(d))) {
    errors.push(`${ref}: dominio no soportado ${JSON.stringify(domain)}`);
  }

  return {
    card: {
      setCode,
      collectorNumber: number,
      name: cleanName(item.name),
      type,
      domain: domain[0],
      domainSecondary: domain[1] ?? null,
      rarity,
      energyCost: intOrNull(item.attributes?.energy),
      powerCost: intOrNull(item.attributes?.power),
      might: intOrNull(item.attributes?.might),
      rulesText: textOrNull(item.text?.plain),
      artist: textOrNull(item.media?.artist),
      imageUrl: textOrNull(item.media?.image_url),
      artPhash: null,
      priceNormalCents: null,
      priceFoilCents: null,
    },
    printedTotal: parsed?.total ?? null,
    variant: variantSuffix(item.name),
  };
}

/** Total impreso más frecuente ('/298') de un set; si no hay, el recuento de la API. */
function printedTotal(totals, fallback) {
  const counts = new Map();
  for (const t of totals) if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
  let best = null;
  for (const [t, n] of counts) if (!best || n > best[1]) best = [t, n];
  return best ? best[0] : fallback;
}

const cardId = (c) => `${c.setCode}-${c.collectorNumber}`;
const compareCards = (a, b) =>
  a.setCode.localeCompare(b.setCode) || a.collectorNumber.localeCompare(b.collectorNumber, 'en', { numeric: true });

async function main() {
  const current = JSON.parse(readFileSync(SEED_PATH, 'utf8'));
  const previous = new Map(current.cards.map((c) => [cardId(c), c]));

  const [rawItems, setsRes] = await Promise.all([
    fetchAllCards(),
    fromDir ? { items: [] } : getJson(`${API}/sets`),
  ]);

  const items = dedupe(rawItems);
  if (items.length !== rawItems.length) console.log(`Duplicados de la API descartados: ${rawItems.length - items.length}`);

  const errors = [];
  const mapped = items.map((item) => ({ item, ...mapCard(item, errors) }));

  // Cada total impreso ('/298') pertenece al set con más cartas con ese total (OGN, SFD…). Los sets de
  // promos (OPP, PR, JDG) reimprimen cartas de otros sets con su número: ahí el número lleva el set de
  // origen ('OPP-OGN-137') para no chocar. El OCR del código impreso encontrará la carta base.
  const totalCounts = new Map();
  for (const { card, printedTotal: t } of mapped) {
    if (!t) continue;
    const key = `${card.setCode}/${t}`;
    totalCounts.set(key, (totalCounts.get(key) ?? 0) + 1);
  }
  const totalOwner = new Map();
  for (const [key, n] of totalCounts) {
    const [set, t] = key.split('/');
    const cur = totalOwner.get(Number(t));
    if (!cur || n > cur.n) totalOwner.set(Number(t), { set, n });
  }
  for (const m of mapped) {
    const owner = m.printedTotal ? totalOwner.get(m.printedTotal)?.set : null;
    if (owner && owner !== m.card.setCode) m.card.collectorNumber = `${owner}-${m.card.collectorNumber}`;
  }
  // Variantes que aún comparten id (p.ej. la versión Metal con el mismo número): sufijo de variante.
  const byId = new Map();
  for (const m of mapped) byId.set(cardId(m.card), [...(byId.get(cardId(m.card)) ?? []), m]);
  for (const group of byId.values()) {
    if (group.length < 2) continue;
    for (const m of group) if (m.variant) m.card.collectorNumber += `-${m.variant}`;
  }

  const cards = [];
  const totalsBySet = new Map();
  const seen = new Set();
  for (const { item, card, printedTotal: total } of mapped) {
    const id = cardId(card);
    if (seen.has(id)) errors.push(`id duplicado ${id} (${item.riftbound_id} · ${item.name})`);
    seen.add(id);
    const old = previous.get(id);
    if (old) {
      card.artPhash = old.artPhash ?? null;
      card.priceNormalCents = old.priceNormalCents ?? null;
      card.priceFoilCents = old.priceFoilCents ?? null;
    }
    cards.push(card);
    if (!totalsBySet.has(card.setCode)) totalsBySet.set(card.setCode, []);
    // Solo cuentan los totales propios del set, no los de las reimpresiones de promos.
    totalsBySet.get(card.setCode).push(totalOwner.get(total)?.set === card.setCode ? total : null);
  }
  if (errors.length) {
    console.error(`✗ ${errors.length} problema(s); no se escribe nada:\n  ${errors.slice(0, 30).join('\n  ')}`);
    process.exit(1);
  }
  cards.sort(compareCards);

  const apiSets = new Map(setsRes.items.map((s) => [String(s.set_id).toUpperCase(), s]));
  const oldSets = new Map(current.sets.map((s) => [s.code, s]));
  const sets = [...totalsBySet.keys()].sort().map((code) => {
    const api = apiSets.get(code);
    const old = oldSets.get(code);
    return {
      code,
      name: api?.name ?? old?.name ?? code,
      releaseDate: api?.published_on ? String(api.published_on).slice(0, 10) : (old?.releaseDate ?? null),
      totalCards: printedTotal(totalsBySet.get(code), api?.card_count ?? totalsBySet.get(code).length),
    };
  });

  const same = JSON.stringify({ sets, cards }) === JSON.stringify({ sets: current.sets, cards: current.cards });
  const catalogVersion = same ? current.catalogVersion : current.catalogVersion + 1;

  const removed = [...previous.keys()].filter((id) => !seen.has(id));
  const added = cards.filter((c) => !previous.has(cardId(c))).length;
  console.log(`Riftcodex: ${cards.length} cartas en ${sets.length} sets (${sets.map((s) => s.code).join(', ')}).`);
  console.log(`Nuevas: ${added} · Eliminadas: ${removed.length} · catalogVersion ${current.catalogVersion} → ${catalogVersion}`);
  if (removed.length) console.log(`  Eliminadas (si alguien las tiene en la colección se conservan en BD): ${removed.slice(0, 10).join(', ')}${removed.length > 10 ? '…' : ''}`);
  if (same) return console.log('Sin cambios.');
  if (dryRun) return console.log('--dry-run: no se escribe nada.');

  // Una carta por línea: diffs legibles sin inflar el archivo.
  const out =
    '{\n' +
    `  "catalogVersion": ${catalogVersion},\n` +
    `  "_comment": ${JSON.stringify(`Generado por scripts/import-catalog.mjs desde Riftcodex (${new Date().toISOString().slice(0, 10)}). No editar a mano. Riftbound y sus imágenes son de Riot Games.`)},\n` +
    `  "sets": [\n${sets.map((s) => `    ${JSON.stringify(s)}`).join(',\n')}\n  ],\n` +
    `  "cards": [\n${cards.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n` +
    '}\n';
  writeFileSync(SEED_PATH, out);
  console.log(`Escrito ${SEED_PATH}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
