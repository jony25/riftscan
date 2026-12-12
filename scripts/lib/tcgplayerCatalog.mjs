/**
 * TCGplayer's product lists (published by TCGCSV) as the third catalog source. Riftcodex and Riot's
 * gallery both miss printings: alternate runes (R05a…), the base runes of some sets and most signed
 * legends (197*). TCGplayer lists every printing it sells, so it is used to
 * - fill the `tcgplayerId` the other sources lack (prices come from it),
 * - fix names the other sources got wrong ('Yordle, Kennen - Heart of the Tempest', 'Defender of Tomorrow'),
 * - add the printings nobody else has, copying the rules of the same card's other printing.
 */
import { groupsUrl, parseGroupsResponse, productsUrl, TCGCSV_HEADERS } from '../../src/features/prices/tcgcsv.ts';
import { normalizeText } from '../../src/utils/normalize.ts';

async function getJson(url) {
  const res = await fetch(url, { headers: TCGCSV_HEADERS });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

/** Every Riftbound group with its products: Map<abbreviation, { group, products }>. */
export async function loadTcgplayer() {
  const groups = parseGroupsResponse(await getJson(groupsUrl()));
  const byCode = new Map();
  for (const group of groups) {
    const products = [];
    for (const p of (await getJson(productsUrl(group.groupId))).results ?? []) {
      const data = Object.fromEntries((p.extendedData ?? []).map((e) => [e.name, e.value]));
      products.push({ id: p.productId, name: String(p.name ?? ''), number: data.Number ?? null, data });
    }
    byCode.set(group.abbreviation, { group, products });
  }
  return byCode;
}

/** Printed number → catalog number: '024/166' → '024', 'R05a' → 'r05a', '197* of 166' → '197*'. Null if unusual. */
export function numberKey(printed) {
  const m = /^\s*([a-z]*\d+[a-z]?\*?)\s*(?:\/\s*\d+)?\s*$/i.exec(printed ?? '');
  if (!m) return null;
  const raw = m[1];
  return /^\d/.test(raw) ? raw.replace(/^(\d+)/, (d) => d.padStart(3, '0')).toLowerCase() : raw.toLowerCase();
}

/** Printed total of a number ('024/166' → 166), or null. */
export function numberTotal(printed) {
  const m = /\/\s*(\d+)\s*$/.exec(printed ?? '');
  return m ? Number(m[1]) : null;
}

/** 'Kennen, Heart of the Tempest (Signature)' → 'Kennen, Heart of the Tempest'; '(R05a)', '(Metal) (Prize Wall)'… */
export function baseName(name) {
  let s = String(name).trim();
  while (/\s*\([^()]*\)$/.test(s)) s = s.replace(/\s*\([^()]*\)$/, '').trim();
  return s;
}

/** The parenthesised tags of a product name: 'X (Metal) (Prize Wall)' → ['Metal', 'Prize Wall']. */
export function nameTags(name) {
  return [...String(name).matchAll(/\(([^()]*)\)/g)].map((m) => m[1].trim());
}

/** Catalog style for champions: 'Kennen, Heart of the Tempest' → 'Kennen - Heart of the Tempest'. */
export function catalogName(tcgBase, championStyle) {
  return championStyle ? tcgBase.replace(', ', ' - ') : tcgBase;
}

const isToken = (p) => /token/i.test(p.data['Card Type'] ?? '') || /^t\d/i.test(p.number ?? '');
/** Printings that are not cards of their own for a collection: oversized battlefields, numbered copies. */
const SKIP_TAGS = /^(oversized|serial numbered)$/i;

/**
 * Fills the `tcgplayerId` of cards without one and fixes misnamed cards. A card matches the product
 * of its set's group with the same printed number and name; numbers prefixed with the origin set
 * ('OPP' card 'OGN-137') match the number after the prefix. Mutates `cards`; returns counts.
 */
export function completeFromTcgplayer(cards, tcg) {
  const used = new Set(cards.map((c) => c.tcgplayerId).filter(Boolean));
  let ids = 0;
  const renamed = [];
  for (const card of cards) {
    const products = tcg.get(card.setCode)?.products ?? [];
    const key = card.collectorNumber.replace(/^[A-Z]{2,4}-/, '').toLowerCase();
    const sameNumber = products.filter((p) => numberKey(p.number) === key);
    const ours = normalizeText(card.name);
    const named = sameNumber.filter((p) => {
      const theirs = normalizeText(baseName(p.name));
      // A tag before the name ('Yordle, Kennen - Heart of the Tempest') or the champion missing ('Defender of Tomorrow').
      return theirs === ours || ours.endsWith(` ${theirs}`) || theirs.endsWith(` ${ours}`);
    });
    const product =
      named.find((p) => p.id === card.tcgplayerId) ?? (card.tcgplayerId ? null : named.length === 1 ? named[0] : null);
    if (!product) continue;
    if (!card.tcgplayerId && !used.has(product.id)) {
      card.tcgplayerId = product.id;
      used.add(product.id);
      ids++;
    }
    const fixed = catalogName(baseName(product.name), card.name.includes(' - '));
    if (normalizeText(fixed) !== ours) {
      renamed.push(`${card.setCode}-${card.collectorNumber}: '${card.name}' → '${fixed}'`);
      card.name = fixed;
    }
  }
  return { ids, renamed };
}

/** 'Champion' → 'c', 'Top 8' → 't8': tells apart printings that share a number in a promo set. */
const tagSuffix = (tags) =>
  tags
    .join(' ')
    .split(/\s+/)
    .map((w) => (/^\d+$/.test(w) ? w : w[0]?.toLowerCase()))
    .join('');

/**
 * Cards for the printings of TCGplayer's groups that none of the other sources has (same set code).
 * Their rules, type, domain and stats come from another printing of the same card; rarity and number
 * from TCGplayer. Promo sets get the origin set in the number like the rest ('OGN-247'), and a tag suffix
 * if two products share it ('SFD-139-c', 'SFD-139-t8'). `totalOwner` maps a printed total to its set.
 * Returns { cards, skipped }.
 */
export function missingPrintings(cards, tcg, { rarities, promoSets, totalOwner }) {
  const ids = new Set(cards.map((c) => `${c.setCode}-${c.collectorNumber}`.toLowerCase()));
  const used = new Set(cards.map((c) => c.tcgplayerId).filter(Boolean));
  const byName = new Map();
  for (const c of cards) {
    const key = normalizeText(c.name);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(c);
  }
  const added = [];
  const skipped = [];
  for (const setCode of new Set(cards.map((c) => c.setCode))) {
    const products = tcg.get(setCode)?.products ?? [];
    const perNumber = new Map();
    for (const p of products) perNumber.set(p.number, (perNumber.get(p.number) ?? 0) + 1);
    for (const p of products) {
      if (!p.number || used.has(p.id) || isToken(p)) continue;
      const tags = nameTags(p.name);
      if (tags.some((t) => SKIP_TAGS.test(t))) continue;
      let number = numberKey(p.number);
      if (!number) {
        skipped.push(`${setCode} ${p.number} ${p.name}: unusual number`);
        continue;
      }
      if (promoSets.has(setCode)) {
        const owner = totalOwner.get(numberTotal(p.number));
        if (owner) number = `${owner}-${number}`;
        const variantTags = tags.filter((t) => !/^(alternate art|signature|overnumbered)$/i.test(t));
        if (perNumber.get(p.number) > 1 && variantTags.length) number += `-${tagSuffix(variantTags)}`;
      }
      if (ids.has(`${setCode}-${number}`.toLowerCase())) continue;
      const tcgBase = baseName(p.name);
      const others = byName.get(normalizeText(tcgBase));
      if (!others?.length) {
        skipped.push(`${setCode}-${number} ${p.name}: no other printing to copy the rules from`);
        continue;
      }
      const base = others.find((c) => c.setCode === setCode) ?? others[0];
      const rarity = rarities.includes(p.data.Rarity) ? p.data.Rarity : promoSets.has(setCode) ? 'Promo' : base.rarity;
      added.push({
        setCode,
        collectorNumber: number,
        name: base.name,
        type: base.type,
        domain: base.domain,
        domainSecondary: base.domainSecondary,
        rarity,
        energyCost: base.energyCost,
        powerCost: base.powerCost,
        might: base.might,
        rulesText: base.rulesText,
        artist: null,
        imageUrl: tcgplayerImageUrl(p.id),
        tcgplayerId: p.id,
        artPhash: null,
        priceNormalCents: null,
        priceFoilCents: null,
        priceUpdatedAt: null,
      });
      ids.add(`${setCode}-${number}`.toLowerCase());
      used.add(p.id);
    }
  }
  return { cards: added, skipped };
}

/** TCGplayer's full-size product image (471×658 for cards). */
export const tcgplayerImageUrl = (productId) =>
  `https://tcgplayer-cdn.tcgplayer.com/product/${productId}_in_1000x1000.jpg`;

/**
 * Champion cards in one format, 'Kennen - Storm of Shuriken': Riftcodex writes most that way but
 * some sets as 'Kennen, Storm of Shuriken'. A name counts as a champion's when another card names
 * that champion before ' - ' or TCGplayer sells it as a champion unit or legend.
 * Mutates `cards`; returns how many changed.
 */
export function unifyChampionNames(cards, tcg) {
  const champions = new Set(cards.filter((c) => c.name.includes(' - ')).map((c) => c.name.split(' - ')[0]));
  for (const { products } of tcg.values()) {
    for (const p of products) {
      const name = baseName(p.name);
      if (/champion|legend/i.test(p.data['Card Type'] ?? '') && name.includes(', ')) champions.add(name.split(', ')[0]);
    }
  }
  let changed = 0;
  for (const card of cards) {
    const comma = card.name.indexOf(', ');
    if (comma < 0 || card.name.includes(' - ') || !champions.has(card.name.slice(0, comma))) continue;
    card.name = `${card.name.slice(0, comma)} - ${card.name.slice(comma + 2)}`;
    changed++;
  }
  return changed;
}

/**
 * Signed printings TCGplayer has no image of borrow the unsigned one's ('RAD-168*' → 'RAD-168'):
 * same art, only the signature is missing.
 */
export function borrowSignedImages(added, cards) {
  const images = new Map(cards.map((c) => [`${c.setCode}-${c.collectorNumber}`, c.imageUrl]));
  let borrowed = 0;
  for (const card of added) {
    if (card.imageUrl || !card.collectorNumber.endsWith('*')) continue;
    card.imageUrl = images.get(`${card.setCode}-${card.collectorNumber.slice(0, -1)}`) ?? null;
    if (card.imageUrl) borrowed++;
  }
  return borrowed;
}

/** Drops the image URL of cards whose TCGplayer image doesn't exist (a few products have none yet). */
export async function dropMissingImages(cards) {
  let missing = 0;
  for (const card of cards) {
    if (!card.imageUrl?.startsWith('https://tcgplayer-cdn.')) continue;
    const res = await fetch(card.imageUrl, { method: 'HEAD', headers: TCGCSV_HEADERS });
    if (!res.ok) {
      card.imageUrl = null;
      missing++;
    }
  }
  return missing;
}
