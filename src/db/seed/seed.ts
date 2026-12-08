import { CARD_TYPES, DOMAINS, RARITIES, type CardSet, type CardType, type Domain, type Rarity } from '@/types/domain';
import { makeCardId, normalizeText, padCollectorNumber } from '@/utils/normalize';

import type { Db, SqlParam } from '../types';
import seedJson from './cards.seed.json';

export interface SeedCard {
  setCode: string;
  collectorNumber: string;
  name: string;
  type: CardType;
  domain: Domain;
  /** Opcional en el JSON: ausente = una sola facción. */
  domainSecondary?: Domain | null;
  rarity: Rarity;
  energyCost: number | null;
  powerCost: number | null;
  might: number | null;
  rulesText: string | null;
  artist: string | null;
  imageUrl: string | null;
  /** Opcional en el JSON. */
  tcgplayerId?: number | null;
  artPhash: string | null;
  /** Céntimos de USD (TCGplayer). */
  priceNormalCents: number | null;
  priceFoilCents: number | null;
  /** YYYY-MM-DD de los datos de precio; null sin precio. */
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
 * Filas por INSERT. Un INSERT multi-fila evita ~1300 viajes al hilo nativo en el primer arranque.
 * 40 × 20 = 800 parámetros: por debajo del límite clásico de SQLite (999).
 */
const CARD_BATCH_SIZE = 40;

/**
 * El precio del seed solo sustituye al guardado si es igual de reciente o más: así una
 * actualización del catálogo no pisa precios más nuevos descargados por la app.
 */
const SEED_PRICE_WINS = `excluded.price_updated_at IS NOT NULL AND (
  cards.price_updated_at IS NULL
  OR (cards.price_normal_cents IS NULL AND cards.price_foil_cents IS NULL)
  OR excluded.price_updated_at >= substr(cards.price_updated_at, 1, 10))`;

/** Parámetros de una carta en el orden de `CARD_INSERT_COLUMNS`. */
function cardParams(card: SeedCard): SqlParam[] {
  const collectorNumber = padCollectorNumber(card.collectorNumber);
  const hasPrice = card.priceNormalCents != null || card.priceFoilCents != null;
  return [
    makeCardId(card.setCode, collectorNumber),
    card.setCode,
    collectorNumber,
    card.name,
    normalizeText(card.name),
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

/** Valida el JSON en tiempo de ejecución para fallar con un mensaje claro y no a mitad de inserción. */
export function parseSeedFile(raw: unknown): SeedFile {
  const file = raw as SeedFile;
  if (!file || typeof file.catalogVersion !== 'number' || !Array.isArray(file.sets) || !Array.isArray(file.cards)) {
    throw new Error('Seed inválido: faltan catalogVersion, sets o cards');
  }
  const setCodes = new Set(file.sets.map((s) => s.code));
  for (const card of file.cards) {
    const ref = `${card.setCode}-${card.collectorNumber}`;
    if (!setCodes.has(card.setCode)) throw new Error(`Seed: ${ref} usa un set inexistente`);
    if (!includes(CARD_TYPES, card.type)) throw new Error(`Seed: ${ref} tipo inválido '${card.type}'`);
    if (!includes(DOMAINS, card.domain)) throw new Error(`Seed: ${ref} dominio inválido '${card.domain}'`);
    if (card.domainSecondary != null && !includes(DOMAINS, card.domainSecondary)) {
      throw new Error(`Seed: ${ref} dominio secundario inválido '${card.domainSecondary}'`);
    }
    if (!includes(RARITIES, card.rarity)) throw new Error(`Seed: ${ref} rareza inválida '${card.rarity}'`);
  }
  return file;
}

/**
 * Inserta/actualiza sets y cartas si la versión del catálogo guardada es menor que la del seed.
 * Es idempotente: no toca `collection_items` y re-ejecutarlo con la misma versión no hace nada.
 * Devuelve `true` si ha aplicado cambios.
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

    // Precio de partida del historial (las tendencias comparan contra él).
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
