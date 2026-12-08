import type { Migration } from './types';

/**
 * Decks imported from a pasted decklist.
 * - `deck_cards.raw_name` keeps the line as written, so unrecognized lines can be shown and fixed.
 * - `card_id` is the printing the list resolved to (NULL if not recognized). Ownership is counted by
 *   card name, so any printing in the collection counts toward the deck.
 *
 * If a future migration rebuilds `cards`, `deck_cards` must point to `cards_new` like the other
 * child tables (see 002).
 */
export const migration004: Migration = {
  version: 4,
  name: 'decks',
  sql: `
CREATE TABLE decks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE deck_cards (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  deck_id   INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  section   TEXT NOT NULL DEFAULT 'main'
            CHECK (section IN ('legend','champion','main','battlefield','rune','sideboard')),
  quantity  INTEGER NOT NULL CHECK (quantity > 0),
  raw_name  TEXT NOT NULL,
  card_id   TEXT REFERENCES cards(id) ON DELETE SET NULL
);
CREATE INDEX idx_deck_cards_deck ON deck_cards(deck_id, position);
CREATE INDEX idx_deck_cards_card ON deck_cards(card_id);
`,
};
