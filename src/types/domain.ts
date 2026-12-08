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
  /** Second domain of dual-domain cards (e.g. Fury/Order legends). */
  domainSecondary: Domain | null;
  rarity: Rarity;
  energyCost: number | null;
  powerCost: number | null;
  might: number | null;
  rulesText: string | null;
  artist: string | null;
  imageUrl: string | null;
  /** TCGplayer product (to match prices). */
  tcgplayerId: number | null;
  artPhash: string | null;
  /** TCGplayer market prices in USD cents. */
  priceNormalCents: number | null;
  priceFoilCents: number | null;
  priceUpdatedAt: string | null;
}

/** Minimal subset the matcher keeps in memory. */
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
  /** Applied unit price (foil or normal), in cents. */
  unitPriceCents: number | null;
}

export interface CollectionSummary {
  totalCards: number;
  uniqueCards: number;
  totalValueCents: number;
}

export const DECK_SECTIONS = ['legend', 'champion', 'main', 'battlefield', 'rune', 'sideboard'] as const;
export type DeckSection = (typeof DECK_SECTIONS)[number];

export interface Deck {
  id: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/** A decklist line as stored: the card it resolved to (null if not recognized). */
export interface DeckEntry {
  id: number;
  position: number;
  section: DeckSection;
  quantity: number;
  rawName: string;
  card: Card | null;
}

/** A printing of a card in the collection, to find it in your binder. */
export interface OwnedPrinting {
  cardId: string;
  setCode: string;
  collectorNumber: string;
  isFoil: boolean;
  quantity: number;
}

export interface DeckListItem extends Deck {
  totalCards: number;
  ownedCards: number;
  unresolvedLines: number;
  coverCardId: string | null;
}
