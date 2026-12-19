#!/usr/bin/env node
/**
 * Imports the real Riftbound catalog from Riftcodex (https://api.riftcodex.com, open JSON, no key)
 * and writes `src/db/seed/cards.seed.json` in the format `parseSeedFile` validates.
 * Sets Riftcodex doesn't have yet, and its missing printings, come from Riot's official card gallery
 * (`lib/officialGallery.mjs`). TCGplayer's products (TCGCSV, `lib/tcgplayerCatalog.mjs`) fill the
 * `tcgplayerId`s both lack and add the printings neither has (alternate runes, signed legends).
 * Riot's content API (`lib/riotContent.mjs`, needs RIOT_API_KEY in `.env.local`) then sets the official
 * rules text, rarity and costs of the printings it lists.
 *
 *   npm run catalog:import               # download, compare and write (bumps catalogVersion on changes)
 *   npm run catalog:import -- --dry-run  # report only
 *   npm run catalog:import -- --from <folder>   # use already downloaded JSON pages (p1.json, p2.json…), Riftcodex only
 *
 * - Keeps `artPhash` and prices from the current seed for cards that already existed (same id).
 *   Prices are filled by `npm run prices:import` (TCGCSV), which uses `tcgplayerId`.
 * - Images are referenced by remote URL: never copied into the repo (Riot's policy).
 * - Fails (exit 1) on an unknown type/domain/rarity or a duplicate id: in that case
 *   the enums must be extended with a new migration before importing.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { championNames, GALLERY_URL, htmlToText, officialToItem, parseGalleryHtml } from './lib/officialGallery.mjs';
import { applyRiotContent, fetchRiotCards, riotApiKey } from './lib/riotContent.mjs';
import { readSeed, writeSeed } from './lib/seedFile.mjs';
import {
  borrowImages,
  completeFromTcgplayer,
  dropMissingImages,
  labelPlatedLegends,
  loadTcgplayer,
  missingPrintings,
  unifyChampionNames,
  withoutFinish,
} from './lib/tcgplayerCatalog.mjs';

const API = 'https://api.riftcodex.com';
const PAGE_SIZE = 100;

// Keep in sync with src/types/domain.ts and the migrations' CHECKs.
const CARD_TYPES = ['Unit', 'Spell', 'Gear', 'Rune', 'Legend', 'Battlefield'];
const DOMAINS = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order', 'Colorless'];
const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Showcase', 'Promo'];
/** Promo sets reprint other sets' cards: their numbers carry the origin set ('OPP' card 'OGN-137'). */
const PROMO_SETS = new Set(['OPP', 'PR', 'JDG']);

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const fromIdx = args.indexOf('--from');
const fromDir = fromIdx >= 0 ? args[fromIdx + 1] : null;

async function getJson(url, headers = { 'User-Agent': 'riftscan-catalog-import', Accept: 'application/json' }) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

/** Domains neither the official gallery nor TCGplayer give, read from the printed card. */
const DOMAIN_FIXES = { 'RAD-009/167': ['Fury'], 'RAD-121/167': ['Order'] };

/** Every card of Riot's official gallery as a Riftcodex-like item. */
async function fetchGallery() {
  const res = await fetch(GALLERY_URL, { headers: { 'User-Agent': 'riftscan-catalog-import', Accept: 'text/html' } });
  if (!res.ok) throw new Error(`${GALLERY_URL} → HTTP ${res.status}`);
  const gallery = parseGalleryHtml(await res.text());
  const champions = championNames(gallery);
  return gallery.map((card) => officialToItem(card, champions)).filter((item) => item.set.set_id);
}

/**
 * Cards of the sets Riftcodex doesn't have, from the official gallery.
 * Their `tcgplayer_id` comes from the TCGCSV group with the same abbreviation, matched by the
 * printed number ('175/167', 'R01a', 'SP1/005'), which is also where the release date comes from.
 * The gallery leaves the type and domain of a few cards empty: TCGplayer's product fills them.
 */
function missingSets(galleryItems, knownSets, tcg) {
  const items = galleryItems.filter((item) => !knownSets.has(item.set.set_id));
  const sets = new Map();
  for (const code of new Set(items.map((i) => i.set.set_id))) {
    const group = tcg.get(code)?.group;
    const products = new Map();
    for (const p of tcg.get(code)?.products ?? []) {
      if (p.number && !products.has(p.number)) products.set(p.number, p);
    }
    const setItems = items.filter((i) => i.set.set_id === code);
    for (const item of setItems) {
      const product = products.get(item.publicCode.slice(code.length + 1));
      item.tcgplayer_id = product?.id ?? null;
      const c = item.classification;
      const tcgType = product?.data['Card Type'];
      if (!c.type && tcgType) c.type = tcgType;
      else if (c.type && tcgType && !tcgType.split(/[;,\s]+/).includes(c.type)) {
        console.warn(`  ${item.publicCode}: the gallery says ${c.type}, TCGplayer says ${tcgType}`);
      }
      if (!c.domain.length && product?.data.Domain) c.domain = product.data.Domain.split(';').map((d) => d.trim());
      if (!c.domain.length && DOMAIN_FIXES[item.publicCode]) c.domain = DOMAIN_FIXES[item.publicCode];
    }
    const priced = setItems.filter((i) => i.tcgplayer_id).length;
    console.log(
      `Official gallery: ${code} ${setItems[0].set.name} · ${setItems.length} cards · ${priced} on TCGplayer`,
    );
    sets.set(code, { name: setItems[0].set.name, releaseDate: group?.publishedOn?.slice(0, 10) ?? null });
  }
  return { items, sets };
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
  if (items.length !== first.total) throw new Error(`Expected ${first.total} cards, got ${items.length}`);
  return items;
}

/**
 * Riftcodex sometimes returns the same card twice: an old record (no tcgplayer_id, sometimes
 * with the name missing the champion: 'Matriarch of War') and a new one with the same riftbound_id and image.
 * Old ones are dropped when a new one exists. Real variants (e.g. Metal, which reuses id and
 * image) have their own tcgplayer_id and are all kept.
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

/**
 * 'ogn-042a-298' → { number: '042a', total: 298 }; 'unl-229*-219' → '229*'; 'sfd-t03' → 't03'; 'ven-sp4-006' → 'sp4'.
 * The official gallery spells the signed ones 'ven-197-star-166'.
 */
function parseRiftboundId(id) {
  const m = /^[a-z]+-([a-z]*\d+[a-z]?\*?)(?:-(\d+))?$/i.exec(String(id ?? '').replace('-star-', '*-'));
  return m ? { number: m[1], total: m[2] ? Number(m[2]) : null } : null;
}

function padNumber(raw) {
  const m = /^(\d+)([a-z]?)(\*?)$/i.exec(raw);
  return m ? m[1].padStart(3, '0') + m[2].toLowerCase() + m[3] : raw;
}

const VARIANT_RE = /\s*\((Signature|Alternate Art|Overnumbered|Metal|Starter|Ultimate|Launch Exclusive|GG EZ)\)\s*$/i;

/**
 * Strips the trailing variant tag ('Vi - Piltover Enforcer (Signature)' → 'Vi - Piltover Enforcer') and
 * the number Riftcodex adds to tell apart tokens ('Recruit (271) // Buff' → 'Recruit // Buff').
 */
function cleanName(name) {
  return name
    .replace(VARIANT_RE, '')
    .replace(/\s*\(\d+\)/g, '')
    .trim();
}

/** Short suffix to tell apart variants sharing a number: 'Metal' → 'm', 'Launch Exclusive' → 'le'. */
function variantSuffix(name) {
  const m = VARIANT_RE.exec(name);
  return m
    ? m[1]
        .split(/\s+/)
        .map((w) => w[0].toLowerCase())
        .join('')
    : null;
}

const intOrNull = (v) => (Number.isInteger(v) ? v : null);
/** tcgplayer_id comes as text ('685522'). */
const idOrNull = (v) => (/^\d+$/.test(String(v ?? '')) ? Number(v) : null);
const textOrNull = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
/** Rules text, without Riftcodex's '[NO TEXT]' placeholder (basic runes). */
const rulesOrNull = (v) => (v && v !== '[NO TEXT]' ? v : null);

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
      // Promo sets are all Promo (Riftcodex calls the Metal Lux OGS-021-m Rare).
      rarity: PROMO_SETS.has(setCode) ? 'Promo' : rarity,
      energyCost: intOrNull(item.attributes?.energy),
      powerCost: intOrNull(item.attributes?.power),
      might: intOrNull(item.attributes?.might),
      // From the HTML when there is one: Riftcodex's plain text glues lines together and keeps '&gt;'.
      rulesText: rulesOrNull(item.text?.rich ? htmlToText(item.text.rich) : textOrNull(item.text?.plain)),
      artist: textOrNull(item.media?.artist),
      imageUrl: textOrNull(item.media?.image_url),
      tcgplayerId: idOrNull(item.tcgplayer_id),
      artPhash: null,
      priceNormalCents: null,
      priceFoilCents: null,
      priceUpdatedAt: null,
    },
    printedTotal: parsed?.total ?? null,
    variant: variantSuffix(item.name),
  };
}

/** Most frequent printed total ('/298') of a set; if none, the API count. */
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

/** Official rules text, rarity and costs from Riot's content API; skipped (with a warning) without a key. */
async function applyOfficialContent(cards) {
  if (fromDir) return;
  const key = riotApiKey();
  if (!key) {
    console.warn(
      'Riot content API: no RIOT_API_KEY (.env.local), skipped: rules text and rarities from the other sources',
    );
    return;
  }
  const { version, cards: riotCards } = await fetchRiotCards(key);
  const { matched, changed, unreadable } = applyRiotContent(cards, riotCards, {
    rarities: RARITIES,
    promoSets: PROMO_SETS,
  });
  console.log(
    `Riot content API ${version}: ${riotCards.length} cards, ${matched} in the catalog · changed: ` +
      `${changed.rulesText} rules texts, ${changed.rarity} rarities, ${changed.energyCost + changed.powerCost} costs`,
  );
  for (const line of unreadable) console.warn(`  kept the other source's ${line} (unknown symbol)`);
}

async function main() {
  const current = readSeed();
  const previous = new Map(current.cards.map((c) => [cardId(c), c]));

  const [rawItems, setsRes] = await Promise.all([fetchAllCards(), fromDir ? { items: [] } : getJson(`${API}/sets`)]);

  const riftcodexItems = dedupe(rawItems);
  if (riftcodexItems.length !== rawItems.length)
    console.log(`Dropped API duplicates: ${rawItems.length - riftcodexItems.length}`);
  const knownSets = new Set(riftcodexItems.map((i) => String(i.set?.set_id ?? '').toUpperCase()));
  const tcg = fromDir ? new Map() : await loadTcgplayer();
  const galleryItems = fromDir ? [] : await fetchGallery();
  const official = missingSets(galleryItems, knownSets, tcg);
  const items = [...riftcodexItems, ...official.items];

  const errors = [];
  const mapped = items.map((item) => ({ item, ...mapCard(item, errors) }));
  // Printings of Riftcodex's sets that only the gallery has (VEN's signed legends, tokens).
  const mappedIds = new Set(mapped.map((m) => cardId(m.card)));
  for (const item of galleryItems.filter((i) => knownSets.has(i.set.set_id))) {
    const itemErrors = [];
    const m = { item, ...mapCard(item, itemErrors) };
    if (mappedIds.has(cardId(m.card))) continue;
    if (itemErrors.length) {
      console.log(`  Gallery only, skipped: ${itemErrors.join('; ')}`);
      continue;
    }
    mapped.push(m);
    mappedIds.add(cardId(m.card));
    console.log(`  Gallery only: ${cardId(m.card)} ${m.card.name}`);
  }

  // Each printed total ('/298') belongs to the set with the most cards with that total (OGN, SFD…). Promo
  // sets (OPP, PR, JDG) reprint cards from other sets with their number: there the number carries the
  // origin set ('OPP-OGN-137') to avoid clashes. OCR of the printed code will find the base card.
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
  // Variants that still share an id (e.g. the Metal version with the same number): variant suffix.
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
    if (seen.has(id)) errors.push(`duplicate id ${id} (${item.riftbound_id} · ${item.name})`);
    seen.add(id);
    const old = previous.get(id);
    if (old) {
      card.artPhash = old.artPhash ?? null;
      card.priceNormalCents = old.priceNormalCents ?? null;
      card.priceFoilCents = old.priceFoilCents ?? null;
      card.priceUpdatedAt = old.priceUpdatedAt ?? null;
    }
    cards.push(card);
    if (!totalsBySet.has(card.setCode)) totalsBySet.set(card.setCode, []);
    // Only the set's own totals count, not those of promo reprints.
    totalsBySet.get(card.setCode).push(totalOwner.get(total)?.set === card.setCode ? total : null);
  }
  const completed = completeFromTcgplayer(cards, tcg);
  console.log(`TCGplayer: ${completed.ids} tcgplayerIds filled, ${completed.renamed.length} names fixed`);
  for (const line of completed.renamed) console.log(`  ${line}`);
  console.log(`Champion names unified: ${unifyChampionNames(cards, tcg)}`);
  const extra = missingPrintings(cards, tcg, {
    rarities: RARITIES,
    promoSets: PROMO_SETS,
    totalOwner: new Map([...totalOwner].map(([t, o]) => [t, o.set])),
  });
  const noImage = await dropMissingImages(extra.cards);
  const borrowed = borrowImages(extra.cards, cards, extra.artSources);
  console.log(
    `TCGplayer only: ${extra.cards.length} printings added (${noImage - borrowed} without an image yet, ` +
      `${borrowed} with the image of the same art's printing)`,
  );
  for (const line of extra.skipped) console.log(`  skipped ${line}`);
  for (const card of extra.cards) {
    const old = previous.get(cardId(card));
    // Same id, same card: a number TCGplayer had wrong may have held another card before (RAD-179*).
    if (old && withoutFinish(old.name) === card.name) {
      card.artPhash = old.artPhash ?? null;
      card.priceNormalCents = old.priceNormalCents ?? null;
      card.priceFoilCents = old.priceFoilCents ?? null;
      card.priceUpdatedAt = old.priceUpdatedAt ?? null;
    }
    cards.push(card);
    seen.add(cardId(card));
    totalsBySet.get(card.setCode).push(null);
  }
  console.log(`Plated Legends labeled: ${labelPlatedLegends(cards, tcg)}`);
  await applyOfficialContent(cards);
  if (errors.length) {
    console.error(`✗ ${errors.length} problem(s); nothing written:\n  ${errors.slice(0, 30).join('\n  ')}`);
    process.exit(1);
  }
  cards.sort(compareCards);

  const apiSets = new Map(setsRes.items.map((s) => [String(s.set_id).toUpperCase(), s]));
  const oldSets = new Map(current.sets.map((s) => [s.code, s]));
  const sets = [...totalsBySet.keys()].sort().map((code) => {
    const api = apiSets.get(code);
    const old = oldSets.get(code);
    const extra = official.sets.get(code);
    return {
      code,
      name: api?.name ?? extra?.name ?? old?.name ?? code,
      releaseDate: api?.published_on
        ? String(api.published_on).slice(0, 10)
        : (old?.releaseDate ?? extra?.releaseDate ?? null),
      totalCards: printedTotal(totalsBySet.get(code), api?.card_count ?? totalsBySet.get(code).length),
    };
  });

  const same = JSON.stringify({ sets, cards }) === JSON.stringify({ sets: current.sets, cards: current.cards });
  const catalogVersion = same ? current.catalogVersion : current.catalogVersion + 1;

  const removed = [...previous.keys()].filter((id) => !seen.has(id));
  const added = cards.filter((c) => !previous.has(cardId(c))).length;
  console.log(`Catalog: ${cards.length} cards in ${sets.length} sets (${sets.map((s) => s.code).join(', ')}).`);
  console.log(
    `New: ${added} · Removed: ${removed.length} · catalogVersion ${current.catalogVersion} → ${catalogVersion}`,
  );
  if (removed.length)
    console.log(
      `  Removed (kept in the database if someone has them in their collection): ${removed.slice(0, 10).join(', ')}${removed.length > 10 ? '…' : ''}`,
    );
  if (same) return console.log('No changes.');
  if (dryRun) return console.log('--dry-run: nothing written.');

  writeSeed({ catalogVersion, sets, cards });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
