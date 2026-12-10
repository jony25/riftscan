import type { Region } from './phash';

/** Width of the gray sample of the guide frame; the height follows the frame's proportion. */
export const SAMPLE_WIDTH = 128;

/**
 * Gray sample of `rect` from the luma (Y) plane of a camera frame, scaled to
 * `outWidth` × `outHeight` by averaging a 2×2 grid of source pixels per output pixel.
 * A worklet: runs on the camera thread, so no photo (and no shutter sound) is needed.
 */
export function sampleLuma(
  luma: Uint8Array,
  rowStride: number,
  rect: Region,
  outWidth: number,
  outHeight: number,
): number[] {
  'worklet';
  const out = new Array<number>(outWidth * outHeight);
  const stepX = rect.width / outWidth;
  const stepY = rect.height / outHeight;
  const maxX = Math.floor(rect.x + rect.width) - 1;
  const maxY = Math.floor(rect.y + rect.height) - 1;
  for (let oy = 0; oy < outHeight; oy++) {
    for (let ox = 0; ox < outWidth; ox++) {
      let sum = 0;
      for (let sy = 0; sy < 2; sy++) {
        const y = Math.min(maxY, Math.floor(rect.y + (oy + (sy + 0.5) / 2) * stepY));
        for (let sx = 0; sx < 2; sx++) {
          const x = Math.min(maxX, Math.floor(rect.x + (ox + (sx + 0.5) / 2) * stepX));
          sum += luma[y * rowStride + x];
        }
      }
      out[oy * outWidth + ox] = sum / 4;
    }
  }
  return out;
}
