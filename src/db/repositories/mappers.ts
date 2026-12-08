import type { Card, CardCondition, CardSet, CardType, CollectionItem, Domain, Rarity } from '@/types/domain';

export interface CardRow {
  id: string;
  set_code: string;
  collector_number: string;
  name: string;
  type: string;
  domain: string;
  domain_secondary: string | null;
  rarity: string;
  energy_cost: number | null;
  power_cost: number | null;
  might: number | null;
  rules_text: string | null;
  artist: string | null;
  image_url: string | null;
  tcgplayer_id: number | null;
  art_phash: string | null;
  price_normal_cents: number | null;
  price_foil_cents: number | null;
  price_updated_at: string | null;
}

export interface SetRow {
  code: string;
  name: string;
  release_date: string | null;
  total_cards: number;
}

export interface CollectionItemRow {
  id: number;
  card_id: string;
  quantity: number;
  condition: string;
  is_foil: number;
  language: string;
  added_at: string;
  updated_at: string;
}

/** Columnas de `cards` con alias `c.` para JOINs. Mantener en sincronía con CardRow. */
export const CARD_COLUMNS = `c.id, c.set_code, c.collector_number, c.name, c.type, c.domain, c.domain_secondary, c.rarity,
  c.energy_cost, c.power_cost, c.might, c.rules_text, c.artist, c.image_url, c.tcgplayer_id, c.art_phash,
  c.price_normal_cents, c.price_foil_cents, c.price_updated_at`;

// Los CHECK de SQLite garantizan los valores de los enums, por eso los casts son seguros.
export function mapCard(row: CardRow): Card {
  return {
    id: row.id,
    setCode: row.set_code,
    collectorNumber: row.collector_number,
    name: row.name,
    type: row.type as CardType,
    domain: row.domain as Domain,
    domainSecondary: row.domain_secondary as Domain | null,
    rarity: row.rarity as Rarity,
    energyCost: row.energy_cost,
    powerCost: row.power_cost,
    might: row.might,
    rulesText: row.rules_text,
    artist: row.artist,
    imageUrl: row.image_url,
    tcgplayerId: row.tcgplayer_id,
    artPhash: row.art_phash,
    priceNormalCents: row.price_normal_cents,
    priceFoilCents: row.price_foil_cents,
    priceUpdatedAt: row.price_updated_at,
  };
}

export function mapSet(row: SetRow): CardSet {
  return { code: row.code, name: row.name, releaseDate: row.release_date, totalCards: row.total_cards };
}

export function mapCollectionItem(row: CollectionItemRow): CollectionItem {
  return {
    id: row.id,
    cardId: row.card_id,
    quantity: row.quantity,
    condition: row.condition as CardCondition,
    isFoil: row.is_foil === 1,
    language: row.language,
    addedAt: row.added_at,
    updatedAt: row.updated_at,
  };
}
