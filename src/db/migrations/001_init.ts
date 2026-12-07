import type { Migration } from './types';

export const migration001: Migration = {
  version: 1,
  name: 'init',
  sql: `
CREATE TABLE sets (
  code          TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  release_date  TEXT,
  total_cards   INTEGER NOT NULL
);

CREATE TABLE cards (
  id                 TEXT PRIMARY KEY,
  set_code           TEXT NOT NULL REFERENCES sets(code),
  collector_number   TEXT NOT NULL,
  name               TEXT NOT NULL,
  name_normalized    TEXT NOT NULL,
  type               TEXT NOT NULL CHECK (type IN ('Unit','Spell','Gear','Rune','Legend','Battlefield')),
  domain             TEXT NOT NULL CHECK (domain IN ('Fury','Calm','Mind','Body','Chaos','Order','Colorless')),
  rarity             TEXT NOT NULL CHECK (rarity IN ('Common','Uncommon','Rare','Epic','Showcase')),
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
CREATE INDEX idx_cards_name_norm ON cards(name_normalized);
CREATE INDEX idx_cards_filters   ON cards(set_code, rarity, domain);

CREATE TABLE collection_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id     TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  condition   TEXT NOT NULL DEFAULT 'NM' CHECK (condition IN ('NM','LP','MP','HP','DMG')),
  is_foil     INTEGER NOT NULL DEFAULT 0 CHECK (is_foil IN (0,1)),
  language    TEXT NOT NULL DEFAULT 'EN',
  added_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (card_id, condition, is_foil, language)
);
CREATE INDEX idx_collection_card ON collection_items(card_id);

CREATE TABLE scan_history (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id     TEXT REFERENCES cards(id) ON DELETE SET NULL,
  method      TEXT NOT NULL CHECK (method IN ('ocr_code','ocr_name','phash','manual')),
  confidence  REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  raw_text    TEXT,
  scanned_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE app_meta (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
`,
};
