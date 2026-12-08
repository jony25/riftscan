import type { Migration } from './types';

/**
 * Catálogo real (Riftcodex): rareza `Promo` y cartas de dos dominios (`domain_secondary`).
 *
 * SQLite no permite modificar un CHECK, así que se reconstruye `cards`. Las tablas hijas se
 * reconstruyen también: con `foreign_keys = ON` (y PRAGMA no se puede cambiar dentro de la
 * transacción de la migración), `DROP TABLE cards` haría un DELETE implícito que dispararía
 * `ON DELETE CASCADE` y vaciaría la colección. Orden: crear tablas nuevas (las hijas apuntan a
 * `cards_new`, no a `cards`) → copiar → borrar hijas viejas → borrar `cards` (ya nadie la
 * referencia) → renombrar. El RENAME de `cards_new` reescribe las FK de las hijas a `cards`
 * (comportamiento moderno de ALTER TABLE, por eso `legacy_alter_table = OFF`).
 * Cubierto por el test «002 conserva colección e historial».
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
