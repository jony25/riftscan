import type { CardCondition, DeckSection } from './domain';

/** Contents of a backup file (collection + decks), as exported and restored. */
export interface BackupCollectionItem {
  cardId: string;
  /** Card name when exported: only for people reading the file, never used to restore. */
  name: string;
  quantity: number;
  condition: CardCondition;
  foil: boolean;
  language: string;
  addedAt: string | null;
  updatedAt: string | null;
}

export interface BackupDeckLine {
  section: DeckSection;
  quantity: number;
  /** Name as pasted; kept so unrecognized lines survive the round trip. */
  name: string;
  cardId: string | null;
}

export interface BackupDeck {
  name: string;
  createdAt: string | null;
  updatedAt: string | null;
  cards: BackupDeckLine[];
}

export interface BackupData {
  collection: BackupCollectionItem[];
  decks: BackupDeck[];
}
