#!/usr/bin/env node
/**
 * Rellena los precios del catálogo con los precios de mercado de TCGplayer publicados por TCGCSV.
 *
 *   npm run prices:import               # descarga y escribe (sube catalogVersion si cambia algo)
 *   npm run prices:import -- --dry-run  # solo informa
 *
 * - Cruza por `tcgplayerId` (lo guarda `npm run catalog:import` desde Riftcodex).
 * - Precios en céntimos de USD: «Normal» → priceNormalCents, foil → priceFoilCents.
 * - `priceUpdatedAt` = fecha de los datos de TCGCSV. La app usa estos precios como base offline
 *   y los refresca en línea con el mismo módulo (src/features/prices/tcgcsv.ts).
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
  const updatedAt = updatedRes.ok ? (await updatedRes.text()).trim().slice(0, 10) : new Date().toISOString().slice(0, 10);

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
    `TCGCSV ${updatedAt}: ${groups.length} grupos, ${prices.size} productos con precio.\n` +
      `Cartas: ${seed.cards.length} · con tcgplayerId ${withId} · con precio ${priced} · cambian ${changed}.`,
  );
  if (changed === 0) return console.log('Sin cambios.');
  if (dryRun) return console.log('--dry-run: no se escribe nada.');
  writeSeed({ catalogVersion: seed.catalogVersion + 1, sets: seed.sets, cards });
  console.log(`catalogVersion ${seed.catalogVersion} → ${seed.catalogVersion + 1}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
