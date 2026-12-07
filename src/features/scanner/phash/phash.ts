/**
 * pHash de 64 bits (perceptual hash) en TS puro.
 *
 * 1. Imagen en escala de grises 32×32.
 * 2. DCT-II 2D.
 * 3. Bloque 8×8 de frecuencias bajas (esquina superior izquierda).
 * 4. Bit = coeficiente > mediana del bloque (sin contar el término DC).
 *
 * Resultado: 16 caracteres hex. Imágenes parecidas → distancia de Hamming pequeña,
 * aunque cambien brillo, contraste o haya algo de ruido/reflejo.
 */

export const PHASH_INPUT_SIZE = 32;
const LOW_FREQ = 8;

/** Tabla de cosenos de la DCT (se calcula una vez). */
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

/** Convierte RGBA (o RGB con `channels = 3`) a luminancia (BT.601). */
export function toGrayscale(pixels: ArrayLike<number>, width: number, height: number, channels = 4): Float64Array {
  const gray = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const o = i * channels;
    gray[i] = 0.299 * pixels[o] + 0.587 * pixels[o + 1] + 0.114 * pixels[o + 2];
  }
  return gray;
}

/**
 * Calcula solo los coeficientes 8×8 de baja frecuencia de la DCT 32×32
 * (separable: filas y luego columnas). Se omiten los factores de normalización de la DCT
 * ortonormal: el hash resultante es una variante estable, y lo importante es que el catálogo
 * (`scripts/`) y la captura usen exactamente esta misma función.
 */
function lowFrequencyDct(gray: ArrayLike<number>): Float64Array {
  const n = PHASH_INPUT_SIZE;
  // rows[y][u] = Σx gray[y][x]·cos(u, x), solo u < 8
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

/** pHash de una imagen gris 32×32 (fila a fila). Devuelve 16 hex. */
export function computePHash(gray: ArrayLike<number>): string {
  if (gray.length !== PHASH_INPUT_SIZE * PHASH_INPUT_SIZE) {
    throw new Error(`pHash espera ${PHASH_INPUT_SIZE}×${PHASH_INPUT_SIZE} píxeles, recibió ${gray.length}`);
  }
  const dct = lowFrequencyDct(gray);
  const med = median(Array.from(dct).slice(1)); // sin el término DC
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

/** Distancia de Hamming entre dos hashes hex de igual longitud. */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) throw new Error('Los hashes deben tener la misma longitud');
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
 * Zona de la ilustración dentro de la carta, en fracciones (0..1) del ancho/alto de la carta.
 * Ajustar con imágenes reales del catálogo; catálogo y captura deben usar la misma.
 */
export const ART_REGION: Region = { x: 0.07, y: 0.06, width: 0.86, height: 0.47 };

/**
 * Reduce una imagen gris a size×size promediando áreas (box filter).
 * Determinista y sin dependencias: mismo resultado en Node (scripts) y en el móvil.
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

/** Recorta una región (en píxeles) de una imagen gris. */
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

/** pHash de una imagen RGBA ya recortada a la ilustración (cualquier tamaño ≥ 32×32). */
export function hashRgba(rgba: ArrayLike<number>, width: number, height: number): string {
  return computePHash(resizeAreaAverage(toGrayscale(rgba, width, height), width, height));
}

/** pHash de la ilustración a partir de la imagen RGBA de una carta completa (recta y recortada). */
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
