import type { Migration } from './types';

/**
 * Precios reales (TCGplayer vía TCGCSV):
 * - `cards.tcgplayer_id` para cruzar los precios con el catálogo.
 * - `price_history`: una foto diaria del precio por carta; de ahí salen las tendencias.
 * Los precios se guardan en céntimos de USD (moneda de TCGplayer).
 *
 * Si una migración futura reconstruye `cards`, `price_history` debe apuntar a `cards_new`
 * igual que las demás tablas hijas (ver 002).
 */
export const migration003: Migration = {
  version: 3,
  name: 'prices',
  sql: `
ALTER TABLE cards ADD COLUMN tcgplayer_id INTEGER;
CREATE INDEX idx_cards_tcgplayer ON cards(tcgplayer_id);

CREATE TABLE price_history (
  card_id       TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  date          TEXT NOT NULL,              -- YYYY-MM-DD (fecha de los datos de TCGCSV)
  normal_cents  INTEGER,
  foil_cents    INTEGER,
  PRIMARY KEY (card_id, date)
) WITHOUT ROWID;
CREATE INDEX idx_price_history_date ON price_history(date);

-- Versiones anteriores ponían fecha de precio aunque no hubiera precio.
UPDATE cards SET price_updated_at = NULL WHERE price_normal_cents IS NULL AND price_foil_cents IS NULL;
`,
};
