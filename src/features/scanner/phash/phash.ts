/**
 * 64-bit pHash (perceptual hash) in pure TS.
 *
 * 1. 32×32 grayscale image.
 * 2. DCT-II 2D.
 * 3. 8×8 block of low frequencies (top-left corner).
 * 4. Bit = coefficient > block median (excluding the DC term).
 *
 * Result: 16 hex characters. Similar images → small Hamming distance,
 * even with changes in brightness, contrast or some noise/glare.
 */

export const PHASH_INPUT_SIZE = 32;
const LOW_FREQ = 8;

/** DCT cosine table (computed once). */
const COS_TABLE: Float64Array = (() => {
  const n = PHASH_INPUT_SIZE;
  const t = new Float64Array(n * n);
  for (let u = 0; u < n; u++) {
    for (let x = 0; x < n; x++) {
      t[u * n + x] = Math.cos(((2 * x + 1) * u * Math.PI) / (2 * n));
    }
  }
  return t;
})();

/** Converts RGBA (or RGB with `channels = 3`) to luminance (BT.601). */
export function toGrayscale(pixels: ArrayLike<number>, width: number, height: number, channels = 4): Float64Array {
  const gray = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const o = i * channels;
    gray[i] = 0.299 * pixels[o] + 0.587 * pixels[o + 1] + 0.114 * pixels[o + 2];
  }
  return gray;
}

/**
 * Computes only the 8×8 low-frequency coefficients of the 32×32 DCT
 * (separable: rows then columns). The orthonormal DCT scale factors are omitted:
 * the resulting hash is a stable variant, and what matters is that the catalog
 * (`scripts/`) and the capture use exactly this same function.
 */
function lowFrequencyDct(gray: ArrayLike<number>): Float64Array {
  const n = PHASH_INPUT_SIZE;
  // rows[y][u] = Σx gray[y][x]·cos(u, x), only u < 8
  const rows = new Float64Array(n * LOW_FREQ);
  for (let y = 0; y < n; y++) {
    for (let u = 0; u < LOW_FREQ; u++) {
      let sum = 0;
      for (let x = 0; x < n; x++) sum += gray[y * n + x] * COS_TABLE[u * n + x];
      rows[y * LOW_FREQ + u] = sum;
    }
  }
  const out = new Float64Array(LOW_FREQ * LOW_FREQ);
  for (let v = 0; v < LOW_FREQ; v++) {
    for (let u = 0; u < LOW_FREQ; u++) {
      let sum = 0;
      for (let y = 0; y < n; y++) sum += rows[y * LOW_FREQ + u] * COS_TABLE[v * n + y];
      out[v * LOW_FREQ + u] = sum;
    }
  }
  return out;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** pHash of a 32×32 gray image (row by row). Returns 16 hex. */
export function computePHash(gray: ArrayLike<number>): string {
  if (gray.length !== PHASH_INPUT_SIZE * PHASH_INPUT_SIZE) {
    throw new Error(`pHash expects ${PHASH_INPUT_SIZE}×${PHASH_INPUT_SIZE} pixels, got ${gray.length}`);
  }
  const dct = lowFrequencyDct(gray);
  const med = median(Array.from(dct).slice(1)); // without the DC term
  let hex = '';
  for (let nibble = 0; nibble < 16; nibble++) {
    let value = 0;
    for (let b = 0; b < 4; b++) {
      value = (value << 1) | (dct[nibble * 4 + b] > med ? 1 : 0);
    }
    hex += value.toString(16);
  }
  return hex;
}

const POPCOUNT_4 = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];

/** Hamming distance between two hex hashes of equal length. */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) throw new Error('Hashes must have the same length');
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    d += POPCOUNT_4[parseInt(a[i], 16) ^ parseInt(b[i], 16)];
  }
  return d;
}

export function isValidPHash(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{16}$/.test(value);
}

export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Artwork area inside the card, as fractions (0..1) of the card width/height.
 * Tune with real catalog images; the catalog and the capture must use the same one.
 */
export const ART_REGION: Region = { x: 0.07, y: 0.06, width: 0.86, height: 0.47 };

/**
 * Scales a gray image down to size×size by averaging areas (box filter).
 * Deterministic and dependency-free: same result in Node (scripts) and on the phone.
 */
export function resizeAreaAverage(
  gray: ArrayLike<number>,
  width: number,
  height: number,
  size = PHASH_INPUT_SIZE,
): Float64Array {
  const out = new Float64Array(size * size);
  for (let ty = 0; ty < size; ty++) {
    const y0 = Math.floor((ty * height) / size);
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * height) / size));
    for (let tx = 0; tx < size; tx++) {
      const x0 = Math.floor((tx * width) / size);
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * width) / size));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1 && y < height; y++) {
        for (let x = x0; x < x1 && x < width; x++) {
          sum += gray[y * width + x];
          count++;
        }
      }
      out[ty * size + tx] = count ? sum / count : 0;
    }
  }
  return out;
}

/** Crops a region (in pixels) from a gray image. */
export function cropGray(gray: ArrayLike<number>, width: number, region: Region): Float64Array {
  const w = Math.max(1, Math.round(region.width));
  const h = Math.max(1, Math.round(region.height));
  const x0 = Math.round(region.x);
  const y0 = Math.round(region.y);
  const out = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) out[y * w + x] = gray[(y0 + y) * width + (x0 + x)];
  }
  return out;
}

/** pHash of an RGBA image already cropped to the artwork (any size ≥ 32×32). */
export function hashRgba(rgba: ArrayLike<number>, width: number, height: number): string {
  return computePHash(resizeAreaAverage(toGrayscale(rgba, width, height), width, height));
}

/** Artwork pHash from the RGBA image of a full card (straight and cropped). */
export function hashCardArt(rgba: ArrayLike<number>, width: number, height: number, art: Region = ART_REGION): string {
  const region: Region = {
    x: art.x * width,
    y: art.y * height,
    width: art.width * width,
    height: art.height * height,
  };
  const cropped = cropGray(toGrayscale(rgba, width, height), width, region);
  const w = Math.max(1, Math.round(region.width));
  const h = Math.max(1, Math.round(region.height));
  return computePHash(resizeAreaAverage(cropped, w, h));
}
