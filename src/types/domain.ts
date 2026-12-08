export const CARD_TYPES = ['Unit', 'Spell', 'Gear', 'Rune', 'Legend', 'Battlefield'] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const DOMAINS = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order', 'Colorless'] as const;
export type Domain = (typeof DOMAINS)[number];

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Showcase', 'Promo'] as const;
export type Rarity = (typeof RARITIES)[number];

export const CONDITIONS = ['NM', 'LP', 'MP', 'HP', 'DMG'] as const;
export type CardCondition = (typeof CONDITIONS)[number];

export type ScanMethod = 'ocr_code' | 'ocr_name' | 'phash' | 'manual';

export interface CardSet {
  code: string;
  name: string;
  releaseDate: string | null;
  totalCards: number;
}

export interface Card {
  id: string;
  setCode: string;
  collectorNumber: string;
  name: string;
  type: CardType;
  domain: Domain;
  /** Segundo dominio de las cartas bicolor (p.ej. leyendas Fury/Order). */
  domainSecondary: Domain | null;
  rarity: Rarity;
  energyCost: number | null;
  powerCost: number | null;
  might: number | null;
  rulesText: string | null;
  artist: string | null;
  imageUrl: string | null;
  /** Producto de TCGplayer (para cruzar precios). */
  tcgplayerId: number | null;
  artPhash: string | null;
  /** Precios de mercado de TCGplayer en céntimos de USD. */
  priceNormalCents: number | null;
  priceFoilCents: number | null;
  priceUpdatedAt: string | null;
}

/** Subconjunto mínimo que el matcher mantiene en memoria. */
export interface CardMatchEntry {
  id: string;
  setCode: string;
  collectorNumber: string;
  nameNormalized: string;
  artPhash: string | null;
}

export interface CollectionItem {
  id: number;
  cardId: string;
  quantity: number;
  condition: CardCondition;
  isFoil: boolean;
  language: string;
  addedAt: string;
  updatedAt: string;
}

export interface CollectionEntry extends CollectionItem {
  card: Card;
  /** Precio unitario aplicado (foil o normal), en céntimos. */
  unitPriceCents: number | null;
}

export interface CollectionSummary {
  totalCards: number;
  uniqueCards: number;
  totalValueCents: number;
}
