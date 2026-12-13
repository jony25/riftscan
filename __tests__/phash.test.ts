import { guideFrame, viewRectToImage } from '@/features/scanner/geometry';
import { sampleLuma } from '@/features/scanner/phash/frameSample';
import {
  combineMatches,
  indexHasArtHashes,
  matchByPHash,
  matchCard,
  rankCandidates,
  resolvePrintingByArt,
} from '@/features/scanner/matching/matchCard';
import { parseCardText } from '@/features/scanner/ocr/parseCardText';
import {
  computePHash,
  hammingDistance,
  CARD_PLACEMENTS,
  hashCardArt,
  hashCardArtPlacements,
  hashGrayArtPlacements,
  hammingDistanceBits,
  isValidPHash,
  pHashBits,
  resizeAreaAverage,
} from '@/features/scanner/phash/phash';
import { CARD_ASPECT_RATIO } from '@/theme/dimensions';
import type { CardMatchEntry } from '@/types/domain';

/**
 * Synthetic 'artwork': gaussian blobs at pseudo-random positions (seed → different
 * image). `gain`/`offset` simulate exposure changes without clipping.
 */
function pattern(width: number, height: number, seed: number, gain = 1, offset = 0): Uint8Array {
  let state = seed * 9301 + 49297;
  const rand = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
  const blobs = Array.from({ length: 12 }, () => ({
    x: rand(),
    y: rand(),
    r: 0.05 + rand() * 0.2,
    a: (rand() - 0.5) * 160,
  }));
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let v = 128;
      for (const b of blobs) {
        const dx = x / width - b.x;
        const dy = y / height - b.y;
        v += b.a * Math.exp(-(dx * dx + dy * dy) / (2 * b.r * b.r));
      }
      const c = Math.max(0, Math.min(255, Math.round(v * gain + offset)));
      const i = (y * width + x) * 4;
      data[i] = c;
      data[i + 1] = c;
      data[i + 2] = c;
      data[i + 3] = 255;
    }
  }
  return data;
}

describe('pHash', () => {
  it('produces 16 hex and is deterministic', () => {
    const img = pattern(320, 440, 1);
    const a = hashCardArt(img, 320, 440);
    expect(isValidPHash(a)).toBe(true);
    expect(hashCardArt(img, 320, 440)).toBe(a);
  });

  it('is robust to brightness and resolution changes', () => {
    const base = hashCardArt(pattern(320, 440, 1), 320, 440);
    expect(hammingDistance(base, hashCardArt(pattern(320, 440, 1, 0.85, 20), 320, 440))).toBeLessThanOrEqual(4);
    expect(hammingDistance(base, hashCardArt(pattern(192, 268, 1), 192, 268))).toBeLessThanOrEqual(6);
  });

  it('finds a card that does not fill the guide frame', () => {
    // The card takes 88% of the frame, a bit down and to the right, on a dark table.
    const [cw, ch] = [288, 396];
    const card = pattern(cw, ch, 1);
    const [fw, fh] = [320, 440];
    const frame = new Uint8Array(fw * fh * 4).fill(30);
    const [ox, oy] = [24, 30];
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const s = (y * cw + x) * 4;
        const d = ((y + oy) * fw + (x + ox)) * 4;
        frame.set(card.subarray(s, s + 4), d);
      }
    }
    const catalog = hashCardArt(card, cw, ch);
    expect(hammingDistance(catalog, hashCardArt(frame, fw, fh))).toBeGreaterThan(10);
    const hashes = hashCardArtPlacements(frame, fw, fh);
    expect(hashes.length).toBeLessThanOrEqual(CARD_PLACEMENTS.length);
    expect(Math.min(...hashes.map((h) => hammingDistance(catalog, h)))).toBeLessThanOrEqual(6);
  });

  it('hashes the whole frame like the catalog at the first placement', () => {
    const img = pattern(192, 268, 3);
    expect(hashCardArtPlacements(img, 192, 268)[0]).toBe(hashCardArt(img, 192, 268));
  });

  it('tells different artworks apart', () => {
    const a = hashCardArt(pattern(320, 440, 1), 320, 440);
    const b = hashCardArt(pattern(320, 440, 4), 320, 440);
    expect(hammingDistance(a, b)).toBeGreaterThan(10);
  });

  it('validates the input size', () => {
    expect(() => computePHash(new Float64Array(10))).toThrow();
  });

  it('hamming counts differing bits', () => {
    expect(hammingDistance('0000000000000000', '0000000000000000')).toBe(0);
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(hammingDistance('000000000000000f', '0000000000000001')).toBe(3);
    const pairs = [
      ['0f0f0f0f0f0f0f0f', 'f0f0f0f0f0f0f0f0'],
      ['ffffffff00000000', '8000000000000001'],
      ['0123456789abcdef', 'fedcba9876543210'],
    ];
    for (const [a, b] of pairs) expect(hammingDistanceBits(pHashBits(a), pHashBits(b))).toBe(hammingDistance(a, b));
  });

  it('resizeAreaAverage averages blocks', () => {
    const gray = [0, 0, 100, 100, 0, 0, 100, 100, 50, 50, 50, 50, 50, 50, 50, 50];
    expect(Array.from(resizeAreaAverage(gray, 4, 4, 2))).toEqual([0, 100, 50, 50]);
  });
});

describe('pHash matching', () => {
  const index: CardMatchEntry[] = [
    {
      id: 'AWK-001',
      setCode: 'AWK',
      collectorNumber: '001',
      nameNormalized: 'ember vanguard',
      artPhash: 'ffff0000ffff0000',
    },
    {
      id: 'AWK-007',
      setCode: 'AWK',
      collectorNumber: '007',
      nameNormalized: 'cinderborn warlord',
      artPhash: '0f0f0f0f0f0f0f0f',
    },
    { id: 'SHF-007', setCode: 'SHF', collectorNumber: '007', nameNormalized: 'rift saboteur', artPhash: null },
  ];

  it('picks the closest within the threshold', () => {
    const m = matchByPHash('0f0f0f0f0f0f0f0e', index);
    expect(m).toEqual({ cardId: 'AWK-007', method: 'phash', confidence: 1 - 1 / 64 });
  });

  it('uses the closest of several photo hashes', () => {
    const m = matchByPHash(['aaaaaaaaaaaaaaaa', 'ffff0000ffff0003'], index);
    expect(m).toEqual({ cardId: 'AWK-001', method: 'phash', confidence: 1 - 2 / 64 });
    expect(matchByPHash([], index)).toBeNull();
  });

  it('asks for confirmation when another card is almost as close', () => {
    const near: CardMatchEntry[] = [
      ...index,
      {
        id: 'AWK-050',
        setCode: 'AWK',
        collectorNumber: '050',
        nameNormalized: 'other card',
        artPhash: '0f0f0f0f0f0f0f0c',
      },
      // A reprint with the same art: the art can't tell which printing it is either.
      {
        id: 'SHF-099',
        setCode: 'SHF',
        collectorNumber: '099',
        nameNormalized: 'cinderborn warlord',
        artPhash: '0f0f0f0f0f0f0f0f',
      },
    ];
    const m = matchByPHash('0f0f0f0f0f0f0f0f', near);
    expect(m?.cardId).toBe('AWK-007');
    expect(m!.confidence).toBeLessThan(0.6);
    const reprint = matchByPHash(
      '0f0f0f0f0f0f0f0f',
      near.filter((e) => e.id !== 'AWK-050'),
    );
    expect(reprint?.confidence).toBeLessThan(0.6);
    const sure = matchByPHash(
      '0f0f0f0f0f0f0f0f',
      near.filter((e) => e.id !== 'AWK-050' && e.id !== 'SHF-099'),
    );
    expect(sure?.confidence).toBe(1);
  });

  describe('resolvePrintingByArt', () => {
    // Three printings of one rune: standard art (two sets) and an alternate art.
    const runes: CardMatchEntry[] = [
      {
        id: 'OGN-166',
        setCode: 'OGN',
        collectorNumber: '166',
        nameNormalized: 'chaos rune',
        artPhash: '9f6439334e92394d',
      },
      {
        id: 'VEN-r05',
        setCode: 'VEN',
        collectorNumber: 'r05',
        nameNormalized: 'chaos rune',
        artPhash: '9f6439334e92394c',
      },
      {
        id: 'VEN-r05a',
        setCode: 'VEN',
        collectorNumber: 'r05a',
        nameNormalized: 'chaos rune',
        artPhash: '8d666d7274d2394c',
      },
      { id: 'VEN-r05b', setCode: 'VEN', collectorNumber: 'r05b', nameNormalized: 'chaos rune', artPhash: null },
      // Another card closer to the blurry photo than any rune: ignored, the name is known.
      {
        id: 'OGN-100',
        setCode: 'OGN',
        collectorNumber: '100',
        nameNormalized: 'gemcraft seer',
        artPhash: '8d666d7274d2394c',
      },
    ];
    const byName = matchCard(parseCardText('Chaos Rune'), runes);
    /** `hash` with its first `bits` bits flipped. */
    const flip = (hash: string, bits: number) =>
      (BigInt(`0x${hash}`) ^ (((1n << BigInt(bits)) - 1n) << BigInt(64 - bits))).toString(16).padStart(16, '0');

    it('picks the alternate art with confidence when it is clearly the closest', () => {
      expect(byName?.ambiguous).toBe(true);
      expect(resolvePrintingByArt(byName, runes, [flip('8d666d7274d2394c', 2)])).toEqual({
        cardId: 'VEN-r05a',
        method: 'phash',
        confidence: 1 - 2 / 64,
      });
    });

    it('stays ambiguous, closest printing first, when the photo is too far or two printings share the art', () => {
      const blurry = resolvePrintingByArt(byName, runes, [flip('8d666d7274d2394c', 18)]);
      expect(blurry).toMatchObject({ cardId: 'VEN-r05a', method: 'ocr_name', ambiguous: true });
      expect(blurry!.confidence).toBeLessThan(0.6);
      const standard = resolvePrintingByArt(byName, runes, ['9f6439334e92394c']);
      expect(standard).toMatchObject({ cardId: 'VEN-r05', ambiguous: true });
    });

    it('leaves other matches and photos without hashes as they are', () => {
      expect(resolvePrintingByArt(byName, runes, [])).toBe(byName);
      const sure = { cardId: 'OGN-100', method: 'ocr_code' as const, confidence: 0.95 };
      expect(resolvePrintingByArt(sure, runes, ['8d666d7274d2394c'])).toBe(sure);
      expect(resolvePrintingByArt(null, runes, ['8d666d7274d2394c'])).toBeNull();
    });

    it('rankCandidates orders printings with the same name by art distance', () => {
      const parsed = parseCardText('Chaos Rune');
      const ids = rankCandidates(parsed, runes, 'VEN-r05a', [flip('9f6439334e92394c', 1)], 4);
      expect(ids).toEqual(['VEN-r05a', 'VEN-r05', 'OGN-166', 'VEN-r05b']);
    });
  });

  it('rejects distances above 10 and tolerates a null art_phash', () => {
    expect(matchByPHash('aaaaaaaaaaaaaaaa', index)).toBeNull();
    expect(indexHasArtHashes(index)).toBe(true);
    expect(indexHasArtHashes([index[2]])).toBe(false);
  });

  it('combineMatches keeps the highest confidence', () => {
    const ocr = { cardId: 'AWK-001', method: 'ocr_name' as const, confidence: 0.5 };
    const ph = { cardId: 'AWK-007', method: 'phash' as const, confidence: 0.9 };
    expect(combineMatches(ocr, null, ph)).toBe(ph);
    expect(combineMatches(null, null)).toBeNull();
  });

  it('rankCandidates puts the match first and adds alternatives without repeats', () => {
    const parsed = { code: { setCode: 'AWX', number: '7' }, nameCandidates: ['cinderborn warlor'] };
    const ids = rankCandidates(parsed, index, 'AWK-007');
    expect(ids[0]).toBe('AWK-007');
    expect(ids).toContain('SHF-007'); // same number, another set
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(3);
  });
});

describe('guide frame geometry', () => {
  it('centered frame at 80% width with card proportions', () => {
    const f = guideFrame(400, 800);
    expect(f.width).toBeCloseTo(320);
    expect(f.height).toBeCloseTo(320 / CARD_ASPECT_RATIO);
    expect(f.x).toBeCloseTo(40);
  });

  it('in short views the frame fits the height', () => {
    const f = guideFrame(800, 400);
    expect(f.height).toBeLessThanOrEqual(400);
    expect(f.width / f.height).toBeCloseTo(CARD_ASPECT_RATIO);
  });

  it('converts view to image pixels with resizeMode cover', () => {
    // View 400×800 (1:2), frame 1080×1920 (9:16) → scales by height, extra width.
    const view = { width: 400, height: 800 };
    const photo = { width: 1080, height: 1920 };
    const r = viewRectToImage({ x: 0, y: 0, width: 400, height: 800 }, view, photo);
    expect(r.y).toBe(0);
    expect(r.height).toBe(1920);
    expect(r.width).toBe(960); // 400 / (800/1920)
    expect(r.x).toBe(60); // (1080 - 960) / 2
  });
});

describe('sampleLuma', () => {
  // 8×4 luma plane with 2 bytes of row padding: value = 10·y + x.
  const stride = 10;
  const luma = new Uint8Array(stride * 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) luma[y * stride + x] = 10 * y + x;

  it('averages 2×2 source pixels per output pixel inside the rectangle', () => {
    const out = sampleLuma(luma, stride, { x: 0, y: 0, width: 8, height: 4 }, 4, 2);
    // Output (0,0) reads x ∈ {0,1}, y ∈ {0,1} → (0+1+10+11)/4.
    expect(out[0]).toBe(5.5);
    expect(out).toHaveLength(8);
    expect(out[7]).toBe((26 + 27 + 36 + 37) / 4);
  });

  it('never reads outside the rectangle or the row padding', () => {
    const out = sampleLuma(luma, stride, { x: 4, y: 2, width: 4, height: 2 }, 3, 3);
    for (const v of out) {
      expect(v).toBeGreaterThanOrEqual(24);
      expect(v).toBeLessThanOrEqual(37);
    }
  });

  it('gives the same art hash as the full image when the frame is the card', () => {
    const [w, h] = [192, 268];
    const rgba = pattern(w, h, 5);
    const gray = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) gray[i] = rgba[i * 4];
    const sample = sampleLuma(gray, w, { x: 0, y: 0, width: w, height: h }, 128, 179);
    const sampleHash = hashGrayArtPlacements(sample, 128, 179)[0];
    expect(hammingDistance(sampleHash, hashCardArt(rgba, w, h))).toBeLessThanOrEqual(4);
  });
});
