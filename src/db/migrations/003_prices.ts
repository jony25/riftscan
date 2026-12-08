import type { Migration } from './types';

/**
 * Real prices (TCGplayer via TCGCSV):
 * - `cards.tcgplayer_id` to match prices with the catalog.
 * - `price_history`: one daily price snapshot per card; trends come from it.
 * Prices are stored in USD cents (TCGplayer's currency).
 *
 * If a future migration rebuilds `cards`, `price_history` must point to `cards_new`
 * like the other child tables (see 002).
 */
export const migration003: Migration = {
  version: 3,
  name: 'prices',
  sql: `
ALTER TABLE cards ADD COLUMN tcgplayer_id INTEGER;
CREATE INDEX idx_cards_tcgplayer ON cards(tcgplayer_id);

CREATE TABLE price_history (
  card_id       TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  date          TEXT NOT NULL,              -- YYYY-MM-DD (date of the TCGCSV data)
  normal_cents  INTEGER,
  foil_cents    INTEGER,
  PRIMARY KEY (card_id, date)
) WITHOUT ROWID;
CREATE INDEX idx_price_history_date ON price_history(date);

-- Older versions set a price date even when there was no price.
UPDATE cards SET price_updated_at = NULL WHERE price_normal_cents IS NULL AND price_foil_cents IS NULL;
`,
};
