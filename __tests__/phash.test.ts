import { guideFrame, needsRotation, viewRectToPhoto } from '@/features/scanner/geometry';
import {
  combineMatches,
  indexHasArtHashes,
  matchByPHash,
  rankCandidates,
} from '@/features/scanner/matching/matchCard';
import {
  computePHash,
  hammingDistance,
  hashCardArt,
  isValidPHash,
  resizeAreaAverage,
} from '@/features/scanner/phash/phash';
import { CARD_ASPECT_RATIO } from '@/theme/dimensions';
import type { CardMatchEntry } from '@/types/domain';

/**
 * «Ilustración» sintética: manchas gaussianas en posiciones pseudoaleatorias (semilla → imagen
 * distinta). `gain`/`offset` simulan cambios de exposición sin saturar.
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
  it('produce 16 hex y es determinista', () => {
    const img = pattern(320, 440, 1);
    const a = hashCardArt(img, 320, 440);
    expect(isValidPHash(a)).toBe(true);
    expect(hashCardArt(img, 320, 440)).toBe(a);
  });

  it('es robusto a cambios de brillo y de resolución', () => {
    const base = hashCardArt(pattern(320, 440, 1), 320, 440);
    expect(hammingDistance(base, hashCardArt(pattern(320, 440, 1, 0.85, 20), 320, 440))).toBeLessThanOrEqual(4);
    expect(hammingDistance(base, hashCardArt(pattern(192, 268, 1), 192, 268))).toBeLessThanOrEqual(6);
  });

  it('distingue ilustraciones distintas', () => {
    const a = hashCardArt(pattern(320, 440, 1), 320, 440);
    const b = hashCardArt(pattern(320, 440, 4), 320, 440);
    expect(hammingDistance(a, b)).toBeGreaterThan(10);
  });

  it('valida el tamaño de entrada', () => {
    expect(() => computePHash(new Float64Array(10))).toThrow();
  });

  it('hamming cuenta bits distintos', () => {
    expect(hammingDistance('0000000000000000', '0000000000000000')).toBe(0);
    expect(hammingDistance('0000000000000000', 'ffffffffffffffff')).toBe(64);
    expect(hammingDistance('000000000000000f', '0000000000000001')).toBe(3);
  });

  it('resizeAreaAverage promedia bloques', () => {
    const gray = [0, 0, 100, 100, 0, 0, 100, 100, 50, 50, 50, 50, 50, 50, 50, 50];
    expect(Array.from(resizeAreaAverage(gray, 4, 4, 2))).toEqual([0, 100, 50, 50]);
  });
});

describe('matching por pHash', () => {
  const index: CardMatchEntry[] = [
    { id: 'AWK-001', setCode: 'AWK', collectorNumber: '001', nameNormalized: 'ember vanguard', artPhash: 'ffff0000ffff0000' },
    { id: 'AWK-007', setCode: 'AWK', collectorNumber: '007', nameNormalized: 'cinderborn warlord', artPhash: '0f0f0f0f0f0f0f0f' },
    { id: 'SHF-007', setCode: 'SHF', collectorNumber: '007', nameNormalized: 'rift saboteur', artPhash: null },
  ];

  it('elige la más cercana dentro del umbral', () => {
    const m = matchByPHash('0f0f0f0f0f0f0f0e', index);
    expect(m).toEqual({ cardId: 'AWK-007', method: 'phash', confidence: 1 - 1 / 64 });
  });

  it('descarta si la distancia supera 10 y tolera art_phash nulo', () => {
    expect(matchByPHash('aaaaaaaaaaaaaaaa', index)).toBeNull();
    expect(indexHasArtHashes(index)).toBe(true);
    expect(indexHasArtHashes([index[2]])).toBe(false);
  });

  it('combineMatches se queda con la mayor confianza', () => {
    const ocr = { cardId: 'AWK-001', method: 'ocr_name' as const, confidence: 0.5 };
    const ph = { cardId: 'AWK-007', method: 'phash' as const, confidence: 0.9 };
    expect(combineMatches(ocr, null, ph)).toBe(ph);
    expect(combineMatches(null, null)).toBeNull();
  });

  it('rankCandidates pone primero el match y añade alternativas sin repetir', () => {
    const parsed = { code: { setCode: 'AWX', number: '7' }, nameCandidates: ['cinderborn warlor'] };
    const ids = rankCandidates(parsed, index, 'AWK-007');
    expect(ids[0]).toBe('AWK-007');
    expect(ids).toContain('SHF-007'); // mismo número, otro set
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(3);
  });
});

describe('geometría del marco guía', () => {
  it('marco centrado al 80 % del ancho con proporción de carta', () => {
    const f = guideFrame(400, 800);
    expect(f.width).toBeCloseTo(320);
    expect(f.height).toBeCloseTo(320 / CARD_ASPECT_RATIO);
    expect(f.x).toBeCloseTo(40);
  });

  it('en vistas bajas el marco se ajusta al alto', () => {
    const f = guideFrame(800, 400);
    expect(f.height).toBeLessThanOrEqual(400);
    expect(f.width / f.height).toBeCloseTo(CARD_ASPECT_RATIO);
  });

  it('convierte de vista a foto con resizeMode cover', () => {
    // Vista 400×800 (1:2), foto 1080×1920 (9:16) → escala por alto, sobra ancho.
    const view = { width: 400, height: 800 };
    const photo = { width: 1080, height: 1920 };
    const r = viewRectToPhoto({ x: 0, y: 0, width: 400, height: 800 }, view, photo);
    expect(r.y).toBe(0);
    expect(r.height).toBe(1920);
    expect(r.width).toBe(960); // 400 / (800/1920)
    expect(r.x).toBe(60); // (1080 - 960) / 2
  });

  it('detecta foto girada respecto a la vista', () => {
    expect(needsRotation({ width: 400, height: 800 }, { width: 1920, height: 1080 })).toBe(true);
    expect(needsRotation({ width: 400, height: 800 }, { width: 1080, height: 1920 })).toBe(false);
  });
});
