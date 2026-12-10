/** @jest-environment node */
import { runMigrations } from '@/db/migrate';
import { getCardById } from '@/db/repositories/cards.repo';
import {
  applyPriceSnapshot,
  getLatestPriceDate,
  getMostValuable,
  getPriceHistory,
  getTrends,
  pickBaseDate,
  referencePriceCents,
} from '@/db/repositories/prices.repo';
import { seedCatalog, type SeedFile } from '@/db/seed/seed';
import { refreshPrices, shouldCheckPrices } from '@/features/prices/refreshPrices';
import { collectPrices, parsePriceResponse, recordPriceCents, toCents } from '@/features/prices/tcgcsv';
import { formatChange } from '@/utils/currency';

import demo from './fixtures/demo.seed.json';
import { createTestDb } from './helpers/nodeDb';

/** Demo seed with tcgplayerId = index + 1000 and prices dated 2026-12-01. */
function pricedSeed(version = 1): SeedFile {
  const base = demo as unknown as SeedFile;
  return {
    ...base,
    catalogVersion: version,
    cards: base.cards.map((c, i) => ({
      ...c,
      tcgplayerId: 1000 + i,
      priceUpdatedAt: c.priceNormalCents != null || c.priceFoilCents != null ? '2026-12-01' : null,
    })),
  };
}

async function setup() {
  const db = createTestDb();
  await runMigrations(db);
  const seed = pricedSeed();
  await seedCatalog(db, seed);
  return { db, seed };
}

describe('tcgcsv', () => {
  it('converts dollars to cents and uses market → mid → low', () => {
    expect(toCents(9.52)).toBe(952);
    expect(toCents(0)).toBeNull();
    expect(toCents('3')).toBeNull();
    expect(recordPriceCents({ marketPrice: null, midPrice: 2.5, lowPrice: 1 })).toBe(250);
    expect(recordPriceCents({ marketPrice: null, midPrice: null, lowPrice: null })).toBeNull();
  });

  it('groups Normal and Foil by product and drops broken records', () => {
    const records = parsePriceResponse({
      results: [
        { productId: 1, marketPrice: 1.5, midPrice: 2, lowPrice: 1, highPrice: 3, subTypeName: 'Normal' },
        { productId: 1, marketPrice: 4, midPrice: 5, lowPrice: 3, highPrice: 9, subTypeName: 'Foil' },
        { productId: 2, marketPrice: null, midPrice: null, lowPrice: null, highPrice: null, subTypeName: 'Foil' },
        { productId: 'x', subTypeName: 'Normal' },
      ],
    });
    expect(records).toHaveLength(3);
    const prices = collectPrices(records);
    expect(prices.get(1)).toEqual({ normalCents: 150, foilCents: 400 });
    expect(prices.has(2)).toBe(false);
  });
});

describe('prices in the database', () => {
  it('the seed stores tcgplayer_id, price and the first history snapshot', async () => {
    const { db } = await setup();
    const card = await getCardById(db, 'AWK-001');
    expect(card?.tcgplayerId).toBe(1000);
    expect(card?.priceUpdatedAt).toBe('2026-12-01');
    expect(await getLatestPriceDate(db)).toBe('2026-12-01');
    expect(await getPriceHistory(db, 'AWK-001')).toEqual([{ date: '2026-12-01', cents: referencePriceCents(card!)! }]);
  });

  it('a new snapshot updates prices and history; an older seed does not overwrite it', async () => {
    const { db } = await setup();
    const n = await applyPriceSnapshot(db, '2026-12-09', new Map([[1000, { normalCents: 999, foilCents: 1999 }]]));
    expect(n).toBe(1);
    const card = await getCardById(db, 'AWK-001');
    expect(card).toMatchObject({ priceNormalCents: 999, priceFoilCents: 1999, priceUpdatedAt: '2026-12-09' });

    // Catalog update with prices from 2026-12-01: must not go back to the old price.
    await seedCatalog(db, pricedSeed(2));
    expect(await getCardById(db, 'AWK-001')).toMatchObject({ priceNormalCents: 999, priceUpdatedAt: '2026-12-09' });
    expect((await getPriceHistory(db, 'AWK-001')).map((p) => p.date)).toEqual(['2026-12-01', '2026-12-09']);
  });

  it('picks the trends base date', () => {
    expect(pickBaseDate(['2026-12-09'], 7)).toBeNull();
    expect(pickBaseDate(['2026-12-09', '2026-12-05', '2026-12-01'], 7)).toBe('2026-12-01');
    expect(pickBaseDate(['2026-12-09', '2026-12-08', '2026-12-04'], 7)).toBe('2026-12-04');
  });

  it('computes the biggest risers and fallers', async () => {
    const { db, seed } = await setup();
    // AWK-001 rises 50%, the second priced card falls 20%.
    const priced = seed.cards
      .map((c, i) => ({ c, id: 1000 + i }))
      .filter(({ c }) => (c.priceNormalCents ?? c.priceFoilCents ?? 0) >= 100);
    const [up, down] = priced;
    const ref = (c: (typeof priced)[number]['c']) => (c.priceNormalCents ?? c.priceFoilCents)!;
    await applyPriceSnapshot(
      db,
      '2026-12-09',
      new Map([
        [up.id, { normalCents: Math.round(ref(up.c) * 1.5), foilCents: null }],
        [down.id, { normalCents: Math.round(ref(down.c) * 0.8), foilCents: null }],
      ]),
    );
    const trends = await getTrends(db, { minCents: 1 });
    expect(trends.fromDate).toBe('2026-12-01');
    expect(trends.toDate).toBe('2026-12-09');
    expect(trends.rising).toHaveLength(1);
    expect(trends.rising[0].change).toBeCloseTo(0.5, 2);
    expect(trends.falling[0].change).toBeCloseTo(-0.2, 2);
    expect(formatChange(trends.rising[0].change, 'es')).toBe('+50 %');
    expect(formatChange(-0.085, 'es')).toBe('−8,5 %');
    expect(formatChange(-0.085, 'en')).toBe('−8.5%');
  });

  it('no trends without two snapshots; most valuable sorts by price', async () => {
    const { db } = await setup();
    expect((await getTrends(db)).rising).toEqual([]);
    const top = await getMostValuable(db, 3);
    const prices = top.map((c) => referencePriceCents(c)!);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });
});

describe('shouldCheckPrices', () => {
  const at = (iso: string) => Date.parse(iso);

  it('checks when it never did or the stored time is unusable', () => {
    expect(shouldCheckPrices(at('2026-12-10T10:00:00Z'), null, '2026-12-09')).toBe(true);
    expect(shouldCheckPrices(at('2026-12-10T10:00:00Z'), 'nonsense', '2026-12-09')).toBe(true);
    expect(shouldCheckPrices(at('2026-12-10T10:00:00Z'), '2026-12-10T11:00:00.000Z', '2026-12-09')).toBe(true);
  });

  it('waits for the next publication (20:00 UTC the next day)', () => {
    const checked = '2026-12-10T12:00:00.000Z';
    expect(shouldCheckPrices(at('2026-12-10T19:59:00Z'), checked, '2026-12-09')).toBe(false);
    expect(shouldCheckPrices(at('2026-12-10T20:00:00Z'), checked, '2026-12-09')).toBe(true);
  });

  it('retries at most hourly while the new day is late', () => {
    expect(shouldCheckPrices(at('2026-12-10T21:30:00Z'), '2026-12-10T21:00:00.000Z', '2026-12-09')).toBe(false);
    expect(shouldCheckPrices(at('2026-12-10T22:00:00Z'), '2026-12-10T21:00:00.000Z', '2026-12-09')).toBe(true);
  });

  it('still checks every 12 h, and when there are no prices yet', () => {
    expect(shouldCheckPrices(at('2026-12-10T08:00:00Z'), '2026-12-09T20:00:00.000Z', '2026-12-09')).toBe(true);
    expect(shouldCheckPrices(at('2026-12-10T08:00:00Z'), '2026-12-10T06:00:00.000Z', null)).toBe(true);
  });
});

describe('refreshPrices', () => {
  const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`);

  function fakeFetch(date: string) {
    const calls: string[] = [];
    const responses: Record<string, unknown> = {
      'https://tcgcsv.com/tcgplayer/89/groups': { results: [{ groupId: 7, abbreviation: 'AWK', name: 'Awakening' }] },
      'https://tcgcsv.com/tcgplayer/89/7/prices': {
        results: [
          { productId: 1000, marketPrice: 12.34, midPrice: 13, lowPrice: 10, highPrice: 20, subTypeName: 'Normal' },
        ],
      },
    };
    const fetchFn = async (url: string, init?: { headers?: Record<string, string> }) => {
      calls.push(url);
      // TCGCSV returns 401 without a custom User-Agent
      if (!init?.headers?.['User-Agent']?.startsWith('RiftScan')) {
        return { ok: false, status: 401, text: async () => '', json: async () => null };
      }
      if (url.endsWith('last-updated.txt'))
        return { ok: true, status: 200, text: async () => `${date}T20:09:21+0000`, json: async () => null };
      if (!(url in responses)) return { ok: false, status: 404, text: async () => '', json: async () => null };
      return { ok: true, status: 200, text: async () => '', json: async () => responses[url] };
    };
    return { fetchFn, calls };
  }

  it('downloads, stores and honors the 12 h interval', async () => {
    const { db } = await setup();
    const { fetchFn, calls } = fakeFetch('2026-12-09');
    expect(await refreshPrices(db, { fetchFn, now: day('2026-12-09') })).toEqual({
      kind: 'updated',
      date: '2026-12-09',
      cards: 1,
    });
    expect((await getCardById(db, 'AWK-001'))?.priceNormalCents).toBe(1234);
    expect(calls).toHaveLength(3);

    expect(await refreshPrices(db, { fetchFn, now: day('2026-12-09') + 3600_000 })).toEqual({ kind: 'fresh' });
    expect(calls).toHaveLength(3);

    // 12 h later, but TCGCSV is still on the same day: prices aren't downloaded again.
    expect(await refreshPrices(db, { fetchFn, now: day('2026-12-10') })).toEqual({
      kind: 'up-to-date',
      date: '2026-12-09',
    });
    expect(calls).toHaveLength(4);
  });

  it('checks again as soon as the next day is due, not 12 h later', async () => {
    const { db } = await setup();
    const { fetchFn, calls } = fakeFetch('2026-12-09');
    await refreshPrices(db, { fetchFn, now: Date.parse('2026-12-10T10:00:00Z') });
    expect(calls).toHaveLength(3);
    // 19:30 UTC: the 10th isn't out yet.
    expect(await refreshPrices(db, { fetchFn, now: Date.parse('2026-12-10T19:30:00Z') })).toEqual({ kind: 'fresh' });
    // 20:30 UTC: only 10.5 h since the last check, but the new day is due, so it asks.
    const later = fakeFetch('2026-12-10');
    expect(await refreshPrices(db, { fetchFn: later.fetchFn, now: Date.parse('2026-12-10T20:30:00Z') })).toEqual({
      kind: 'updated',
      date: '2026-12-10',
      cards: 1,
    });
  });

  it('propagates network errors without touching prices', async () => {
    const { db } = await setup();
    const before = await getCardById(db, 'AWK-001');
    const fetchFn = async () => {
      throw new Error('offline');
    };
    await expect(refreshPrices(db, { fetchFn, force: true })).rejects.toThrow('offline');
    expect(await getCardById(db, 'AWK-001')).toEqual(before);
  });
});
