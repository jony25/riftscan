#!/usr/bin/env node
/**
 * Fills catalog prices with the TCGplayer market prices published by TCGCSV.
 *
 *   npm run prices:import               # download and write (bumps catalogVersion if anything changes)
 *   npm run prices:import -- --dry-run  # report only
 *
 * - Matches by `tcgplayerId` (stored by `npm run catalog:import` from Riftcodex).
 * - Prices in USD cents: 'Normal' → priceNormalCents, foil → priceFoilCents.
 * - `priceUpdatedAt` = date of the TCGCSV data. The app uses these prices as its offline baseline
 *   and refreshes them online with the same module (src/features/prices/tcgcsv.ts).
 */
import {
  collectPrices,
  groupsUrl,
  lastUpdatedUrl,
  parseGroupsResponse,
  parsePriceResponse,
  pricesUrl,
  TCGCSV_HEADERS,
} from '../src/features/prices/tcgcsv.ts';
import { readSeed, writeSeed } from './lib/seedFile.mjs';

const dryRun = process.argv.includes('--dry-run');

async function getJson(url) {
  const res = await fetch(url, { headers: TCGCSV_HEADERS });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const seed = readSeed();
  const updatedRes = await fetch(lastUpdatedUrl(), { headers: TCGCSV_HEADERS });
  const updatedAt = updatedRes.ok
    ? (await updatedRes.text()).trim().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const groups = parseGroupsResponse(await getJson(groupsUrl()));
  const prices = new Map();
  for (const g of groups) {
    const records = parsePriceResponse(await getJson(pricesUrl(g.groupId)));
    for (const [productId, p] of collectPrices(records)) prices.set(productId, p);
    process.stdout.write(`\r${g.abbreviation ?? g.groupId}: ${records.length} precios`.padEnd(40));
  }
  process.stdout.write('\n');

  let withId = 0;
  let priced = 0;
  let changed = 0;
  const cards = seed.cards.map((card) => {
    if (card.tcgplayerId == null) return card;
    withId++;
    const p = prices.get(card.tcgplayerId);
    if (!p) return card;
    priced++;
    if (p.normalCents === card.priceNormalCents && p.foilCents === card.priceFoilCents) return card;
    changed++;
    return { ...card, priceNormalCents: p.normalCents, priceFoilCents: p.foilCents, priceUpdatedAt: updatedAt };
  });

  console.log(
    `TCGCSV ${updatedAt}: ${groups.length} groups, ${prices.size} products with a price.\n` +
      `Cards: ${seed.cards.length} · with tcgplayerId ${withId} · priced ${priced} · changing ${changed}.`,
  );
  if (changed === 0) return console.log('No changes.');
  if (dryRun) return console.log('--dry-run: nothing written.');
  writeSeed({ catalogVersion: seed.catalogVersion + 1, sets: seed.sets, cards });
  console.log(`catalogVersion ${seed.catalogVersion} → ${seed.catalogVersion + 1}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
