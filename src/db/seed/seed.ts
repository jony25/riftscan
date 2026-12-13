import { CARD_TYPES, DOMAINS, RARITIES, type CardSet, type CardType, type Domain, type Rarity } from '@/types/domain';
import { makeCardId, normalizeCardName, padCollectorNumber } from '@/utils/normalize';

import type { Db, SqlParam } from '../types';
import seedJson from './cards.seed.json';

export interface SeedCard {
  setCode: string;
  collectorNumber: string;
  name: string;
  type: CardType;
  domain: Domain;
  /** Optional in the JSON: missing = single domain. */
  domainSecondary?: Domain | null;
  rarity: Rarity;
  energyCost: number | null;
  powerCost: number | null;
  might: number | null;
  rulesText: string | null;
  artist: string | null;
  imageUrl: string | null;
  /** Optional in the JSON. */
  tcgplayerId?: number | null;
  artPhash: string | null;
  /** USD cents (TCGplayer). */
  priceNormalCents: number | null;
  priceFoilCents: number | null;
  /** YYYY-MM-DD of the price data; null without a price. */
  priceUpdatedAt?: string | null;
}

export interface SeedFile {
  catalogVersion: number;
  sets: CardSet[];
  cards: SeedCard[];
}

const CATALOG_VERSION_KEY = 'catalog_version';

const CARD_INSERT_COLUMNS = [
  'id',
  'set_code',
  'collector_number',
  'name',
  'name_normalized',
  'type',
  'domain',
  'domain_secondary',
  'rarity',
  'energy_cost',
  'power_cost',
  'might',
  'rules_text',
  'artist',
  'image_url',
  'tcgplayer_id',
  'art_phash',
  'price_normal_cents',
  'price_foil_cents',
  'price_updated_at',
] as const;
const CARD_ROW_PLACEHOLDERS = `(${CARD_INSERT_COLUMNS.map(() => '?').join(', ')})`;
/**
 * Rows per INSERT. A multi-row INSERT avoids ~1300 trips to the native thread on first launch.
 * 40 × 20 = 800 parameters: below the classic SQLite limit (999).
 */
const CARD_BATCH_SIZE = 40;

/**
 * The seed's price only replaces the stored one if it is as recent or newer, so a
 * catalog update doesn't overwrite newer prices downloaded by the app.
 */
const SEED_PRICE_WINS = `excluded.price_updated_at IS NOT NULL AND (
  cards.price_updated_at IS NULL
  OR (cards.price_normal_cents IS NULL AND cards.price_foil_cents IS NULL)
  OR excluded.price_updated_at >= substr(cards.price_updated_at, 1, 10))`;

/** Parameters of a card in `CARD_INSERT_COLUMNS` order. */
function cardParams(card: SeedCard): SqlParam[] {
  const collectorNumber = padCollectorNumber(card.collectorNumber);
  const hasPrice = card.priceNormalCents != null || card.priceFoilCents != null;
  return [
    makeCardId(card.setCode, collectorNumber),
    card.setCode,
    collectorNumber,
    card.name,
    normalizeCardName(card.name),
    card.type,
    card.domain,
    card.domainSecondary ?? null,
    card.rarity,
    card.energyCost,
    card.powerCost,
    card.might,
    card.rulesText,
    card.artist,
    card.imageUrl,
    card.tcgplayerId ?? null,
    card.artPhash,
    card.priceNormalCents,
    card.priceFoilCents,
    hasPrice ? (card.priceUpdatedAt ?? null) : null,
  ];
}

function includes<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

/** Validates the JSON at runtime to fail with a clear message instead of halfway through inserting. */
export function parseSeedFile(raw: unknown): SeedFile {
  const file = raw as SeedFile;
  if (!file || typeof file.catalogVersion !== 'number' || !Array.isArray(file.sets) || !Array.isArray(file.cards)) {
    throw new Error('Invalid seed: missing catalogVersion, sets or cards');
  }
  const setCodes = new Set(file.sets.map((s) => s.code));
  for (const card of file.cards) {
    const ref = `${card.setCode}-${card.collectorNumber}`;
    if (!setCodes.has(card.setCode)) throw new Error(`Seed: ${ref} usa un set inexistente`);
    if (!includes(CARD_TYPES, card.type)) throw new Error(`Seed: ${ref} invalid type '${card.type}'`);
    if (!includes(DOMAINS, card.domain)) throw new Error(`Seed: ${ref} invalid domain '${card.domain}'`);
    if (card.domainSecondary != null && !includes(DOMAINS, card.domainSecondary)) {
      throw new Error(`Seed: ${ref} invalid secondary domain '${card.domainSecondary}'`);
    }
    if (!includes(RARITIES, card.rarity)) throw new Error(`Seed: ${ref} invalid rarity '${card.rarity}'`);
  }
  return file;
}

/**
 * Inserts/updates sets and cards if the stored catalog version is lower than the seed's.
 * Idempotent: never touches `collection_items`, and re-running it with the same version does nothing.
 * Returns `true` if it applied changes.
 */
export async function seedCatalog(db: Db, raw: unknown = seedJson): Promise<boolean> {
  const seed = parseSeedFile(raw);
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM app_meta WHERE key = ?', [
    CATALOG_VERSION_KEY,
  ]);
  const stored = row ? Number(row.value) : 0;
  if (stored >= seed.catalogVersion) return false;

  await db.withTransactionAsync(async () => {
    for (const set of seed.sets) {
      await db.runAsync(
        `INSERT INTO sets (code, name, release_date, total_cards) VALUES (?, ?, ?, ?)
         ON CONFLICT(code) DO UPDATE SET name = excluded.name, release_date = excluded.release_date,
           total_cards = excluded.total_cards`,
        [set.code, set.name, set.releaseDate, set.totalCards],
      );
    }

    for (let i = 0; i < seed.cards.length; i += CARD_BATCH_SIZE) {
      const batch = seed.cards.slice(i, i + CARD_BATCH_SIZE);
      const params = batch.flatMap((card) => cardParams(card));
      await db.runAsync(
        `INSERT INTO cards (${CARD_INSERT_COLUMNS.join(', ')})
         VALUES ${batch.map(() => CARD_ROW_PLACEHOLDERS).join(', ')}
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name, name_normalized = excluded.name_normalized, type = excluded.type,
           domain = excluded.domain, domain_secondary = excluded.domain_secondary, rarity = excluded.rarity,
           energy_cost = excluded.energy_cost, power_cost = excluded.power_cost, might = excluded.might,
           rules_text = excluded.rules_text, artist = excluded.artist, image_url = excluded.image_url,
           tcgplayer_id = excluded.tcgplayer_id, art_phash = excluded.art_phash,
           price_normal_cents = CASE WHEN ${SEED_PRICE_WINS} THEN excluded.price_normal_cents ELSE cards.price_normal_cents END,
           price_foil_cents = CASE WHEN ${SEED_PRICE_WINS} THEN excluded.price_foil_cents ELSE cards.price_foil_cents END,
           price_updated_at = CASE WHEN ${SEED_PRICE_WINS} THEN excluded.price_updated_at ELSE cards.price_updated_at END`,
        params,
      );
    }

    // Starting price for the history (trends compare against it).
    await db.runAsync(
      `INSERT OR IGNORE INTO price_history (card_id, date, normal_cents, foil_cents)
       SELECT id, substr(price_updated_at, 1, 10), price_normal_cents, price_foil_cents
       FROM cards WHERE price_updated_at IS NOT NULL`,
      [],
    );

    await db.runAsync(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [CATALOG_VERSION_KEY, String(seed.catalogVersion)],
    );
  });
  return true;
}
