import type { Migration } from './types';

/**
 * Real catalog (Riftcodex): `Promo` rarity and dual-domain cards (`domain_secondary`).
 *
 * SQLite can't alter a CHECK, so `cards` is rebuilt. Child tables are rebuilt too:
 * with `foreign_keys = ON` (and PRAGMA can't change inside the migration's
 * transaction), `DROP TABLE cards` would run an implicit DELETE that fires
 * `ON DELETE CASCADE` and empties the collection. Order: create new tables (children point to
 * `cards_new`, not `cards`) → copy → drop old children → drop `cards` (nothing references
 * it any more) → rename. Renaming `cards_new` rewrites the children's FKs to `cards`
 * (modern ALTER TABLE behavior, hence `legacy_alter_table = OFF`).
 * Covered by the test '002 keeps the collection and history'.
 */
export const migration002: Migration = {
  version: 2,
  name: 'promo_secondary_domain',
  sql: `
PRAGMA legacy_alter_table = OFF;

CREATE TABLE cards_new (
  id                 TEXT PRIMARY KEY,
  set_code           TEXT NOT NULL REFERENCES sets(code),
  collector_number   TEXT NOT NULL,
  name               TEXT NOT NULL,
  name_normalized    TEXT NOT NULL,
  type               TEXT NOT NULL CHECK (type IN ('Unit','Spell','Gear','Rune','Legend','Battlefield')),
  domain             TEXT NOT NULL CHECK (domain IN ('Fury','Calm','Mind','Body','Chaos','Order','Colorless')),
  domain_secondary   TEXT CHECK (domain_secondary IS NULL OR domain_secondary IN ('Fury','Calm','Mind','Body','Chaos','Order','Colorless')),
  rarity             TEXT NOT NULL CHECK (rarity IN ('Common','Uncommon','Rare','Epic','Showcase','Promo')),
  energy_cost        INTEGER,
  power_cost         INTEGER,
  might              INTEGER,
  rules_text         TEXT,
  artist             TEXT,
  image_url          TEXT,
  art_phash          TEXT CHECK (art_phash IS NULL OR length(art_phash) = 16),
  price_normal_cents INTEGER CHECK (price_normal_cents IS NULL OR price_normal_cents >= 0),
  price_foil_cents   INTEGER CHECK (price_foil_cents IS NULL OR price_foil_cents >= 0),
  price_updated_at   TEXT,
  UNIQUE (set_code, collector_number)
);
INSERT INTO cards_new (id, set_code, collector_number, name, name_normalized, type, domain, rarity,
  energy_cost, power_cost, might, rules_text, artist, image_url, art_phash,
  price_normal_cents, price_foil_cents, price_updated_at)
SELECT id, set_code, collector_number, name, name_normalized, type, domain, rarity,
  energy_cost, power_cost, might, rules_text, artist, image_url, art_phash,
  price_normal_cents, price_foil_cents, price_updated_at
FROM cards;

CREATE TABLE collection_items_new (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id     TEXT NOT NULL REFERENCES cards_new(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  condition   TEXT NOT NULL DEFAULT 'NM' CHECK (condition IN ('NM','LP','MP','HP','DMG')),
  is_foil     INTEGER NOT NULL DEFAULT 0 CHECK (is_foil IN (0,1)),
  language    TEXT NOT NULL DEFAULT 'EN',
  added_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (card_id, condition, is_foil, language)
);
INSERT INTO collection_items_new SELECT id, card_id, quantity, condition, is_foil, language, added_at, updated_at
FROM collection_items;

CREATE TABLE scan_history_new (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id     TEXT REFERENCES cards_new(id) ON DELETE SET NULL,
  method      TEXT NOT NULL CHECK (method IN ('ocr_code','ocr_name','phash','manual')),
  confidence  REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  raw_text    TEXT,
  scanned_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO scan_history_new SELECT id, card_id, method, confidence, raw_text, scanned_at FROM scan_history;

DROP TABLE collection_items;
DROP TABLE scan_history;
DROP TABLE cards;

ALTER TABLE cards_new RENAME TO cards;
ALTER TABLE collection_items_new RENAME TO collection_items;
ALTER TABLE scan_history_new RENAME TO scan_history;

CREATE INDEX idx_cards_name_norm ON cards(name_normalized);
CREATE INDEX idx_cards_filters   ON cards(set_code, rarity, domain);
CREATE INDEX idx_cards_domain2   ON cards(domain_secondary);
CREATE INDEX idx_collection_card ON collection_items(card_id);
`,
};
