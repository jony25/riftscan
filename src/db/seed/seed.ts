import { CARD_TYPES, DOMAINS, RARITIES, type CardSet, type CardType, type Domain, type Rarity } from '@/types/domain';
import { makeCardId, normalizeText, padCollectorNumber } from '@/utils/normalize';

import type { Db } from '../types';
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
  artPhash: string | null;
  priceNormalCents: number | null;
  priceFoilCents: number | null;
}

export interface SeedFile {
  catalogVersion: number;
  sets: CardSet[];
  cards: SeedCard[];
}

const CATALOG_VERSION_KEY = 'catalog_version';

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

    const now = new Date().toISOString();
    for (const card of seed.cards) {
      const collectorNumber = padCollectorNumber(card.collectorNumber);
      await db.runAsync(
        `INSERT INTO cards (id, set_code, collector_number, name, name_normalized, type, domain, domain_secondary, rarity,
           energy_cost, power_cost, might, rules_text, artist, image_url, art_phash,
           price_normal_cents, price_foil_cents, price_updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name, name_normalized = excluded.name_normalized, type = excluded.type,
           domain = excluded.domain, domain_secondary = excluded.domain_secondary, rarity = excluded.rarity, energy_cost = excluded.energy_cost,
           power_cost = excluded.power_cost, might = excluded.might, rules_text = excluded.rules_text,
           artist = excluded.artist, image_url = excluded.image_url, art_phash = excluded.art_phash,
           price_normal_cents = excluded.price_normal_cents, price_foil_cents = excluded.price_foil_cents,
           price_updated_at = excluded.price_updated_at`,
        [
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
          card.artPhash,
          card.priceNormalCents,
          card.priceFoilCents,
          now,
        ],
      );
    }

    await db.runAsync(
      `INSERT INTO app_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [CATALOG_VERSION_KEY, String(seed.catalogVersion)],
    );
  });
  return true;
}
