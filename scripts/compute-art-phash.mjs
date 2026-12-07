#!/usr/bin/env node
/**
 * Calcula el pHash de la ilustración (`art_phash`) de imágenes de cartas completas.
 *
 *   node scripts/compute-art-phash.mjs <carpeta-con-jpg> [--write]
 *
 * - Cada imagen debe llamarse como el id de la carta: `AWK-007.jpg`.
 * - Debe ser la carta entera, recta y recortada al borde (como las imágenes oficiales).
 * - Sin `--write` imprime `{ id: hash }`. Con `--write` rellena `artPhash` en
 *   src/db/seed/cards.seed.json y sube `catalogVersion` para forzar el re-seed.
 *
 * Usa exactamente la misma función (`hashCardArt`) que el escáner en el móvil.
 * Requiere Node ≥ 23.6 (importa TypeScript directamente).
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

import jpeg from 'jpeg-js';

import { hashCardArt } from '../src/features/scanner/phash/phash.ts';

const [dir, flag] = process.argv.slice(2);
if (!dir) {
  console.error('Uso: node scripts/compute-art-phash.mjs <carpeta-con-jpg> [--write]');
  process.exit(1);
}

const hashes = {};
for (const file of readdirSync(dir)) {
  if (!/\.jpe?g$/i.test(file)) continue;
  const id = basename(file, extname(file)).toUpperCase();
  const img = jpeg.decode(readFileSync(join(dir, file)), { useTArray: true, formatAsRGBA: true });
  hashes[id] = hashCardArt(img.data, img.width, img.height);
}
console.log(JSON.stringify(hashes, null, 2));

if (flag === '--write') {
  const seedPath = new URL('../src/db/seed/cards.seed.json', import.meta.url);
  const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
  let updated = 0;
  for (const card of seed.cards) {
    const id = `${card.setCode}-${card.collectorNumber}`;
    if (hashes[id]) {
      card.artPhash = hashes[id];
      updated++;
    }
  }
  seed.catalogVersion += 1;
  writeFileSync(seedPath, `${JSON.stringify(seed, null, 2)}\n`);
  console.error(`Actualizadas ${updated} cartas. catalogVersion → ${seed.catalogVersion}`);
}
