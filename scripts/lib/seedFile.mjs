// Lectura/escritura de src/db/seed/cards.seed.json, compartida por los scripts de importación.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SEED_PATH = join(ROOT, 'src/db/seed/cards.seed.json');

export function readSeed() {
  return JSON.parse(readFileSync(SEED_PATH, 'utf8'));
}

/** Una carta por línea: diffs legibles sin inflar el archivo. */
export function writeSeed({ catalogVersion, sets, cards }) {
  const comment =
    `Generado por scripts/import-catalog.mjs (Riftcodex) y scripts/import-prices.mjs (TCGCSV) ` +
    `el ${new Date().toISOString().slice(0, 10)}. No editar a mano. Riftbound y sus imágenes son de Riot Games.`;
  const out =
    '{\n' +
    `  "catalogVersion": ${catalogVersion},\n` +
    `  "_comment": ${JSON.stringify(comment)},\n` +
    `  "sets": [\n${sets.map((s) => `    ${JSON.stringify(s)}`).join(',\n')}\n  ],\n` +
    `  "cards": [\n${cards.map((c) => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n` +
    '}\n';
  writeFileSync(SEED_PATH, out);
  console.log(`Escrito ${SEED_PATH}`);
}
