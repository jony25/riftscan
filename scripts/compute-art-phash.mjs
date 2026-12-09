#!/usr/bin/env node
/**
 * Computes the artwork pHash (`art_phash`) from images of full cards.
 *
 *   node scripts/compute-art-phash.mjs <folder-with-jpgs> [--write]
 *
 * - Each image must be named after the card id: `AWK-007.jpg`. Write `*` (signed
 *   variants such as `OGN-299*`, not allowed in Windows file names) as `_`: `OGN-299_.jpg`.
 * - It must be the whole card, straight and cropped to the edge (like the official images).
 * - Without `--write` it prints `{ id: hash }`. With `--write` it fills `artPhash` in
 *   src/db/seed/cards.seed.json and bumps `catalogVersion` to force a re-seed.
 *
 * Uses exactly the same function (`hashCardArt`) as the scanner on the phone.
 * Requires Node ≥ 23.6 (imports TypeScript directly).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

import jpeg from 'jpeg-js';

import { hashCardArt } from '../src/features/scanner/phash/phash.ts';
import { readSeed, writeSeed } from './lib/seedFile.mjs';

const [dir, flag] = process.argv.slice(2);
if (!dir) {
  console.error('Usage: node scripts/compute-art-phash.mjs <folder-with-jpgs> [--write]');
  process.exit(1);
}

const hashes = {};
for (const file of readdirSync(dir)) {
  if (!/\.jpe?g$/i.test(file)) continue;
  const id = basename(file, extname(file)).replaceAll('_', '*');
  const img = jpeg.decode(readFileSync(join(dir, file)), { useTArray: true, formatAsRGBA: true });
  hashes[id] = hashCardArt(img.data, img.width, img.height);
}
console.log(JSON.stringify(hashes, null, 2));

if (flag === '--write') {
  const seed = readSeed();
  let updated = 0;
  for (const card of seed.cards) {
    const id = `${card.setCode}-${card.collectorNumber}`;
    if (hashes[id]) {
      card.artPhash = hashes[id];
      updated++;
    }
  }
  seed.catalogVersion += 1;
  writeSeed(seed);
  console.error(`Updated ${updated} cards. catalogVersion → ${seed.catalogVersion}`);
}
