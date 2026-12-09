import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { needsRotation, viewRectToPhoto } from '../geometry';
import { hashCardArtPlacements, type Region } from './phash';

/** Width the card crop is scaled down to before decoding it in JS. */
const CARD_DECODE_WIDTH = 192;

interface Size {
  width: number;
  height: number;
}

/**
 * Camera photo → artwork pHashes (one per possible card placement inside the guide frame).
 * 1. Crops the guide frame area (converted from view coordinates to photo pixels).
 * 2. Scales it down to ~192 px wide natively (expo-image-manipulator) and exports a JPEG.
 * 3. Decodes it in JS (jpeg-js) and computes the artwork pHash with `hashCardArt`,
 *    at every `CARD_PLACEMENTS` (same art crop and hash as `scripts/compute-art-phash.mjs`).
 */
export async function hashPhotoArt(photoUri: string, view: Size, guide: Region): Promise<string[]> {
  const original = await ImageManipulator.manipulate(photoUri).renderAsync();
  let photo: Size = { width: original.width, height: original.height };

  const context = ImageManipulator.manipulate(photoUri);
  if (needsRotation(view, photo)) {
    // TODO(device): check the direction against Vision Camera's EXIF orientation.
    context.rotate(90);
    photo = { width: photo.height, height: photo.width };
  }
  const cardRect = viewRectToPhoto(guide, view, photo);
  context
    .crop({ originX: cardRect.x, originY: cardRect.y, width: cardRect.width, height: cardRect.height })
    .resize({ width: CARD_DECODE_WIDTH });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95, base64: true });
  if (!saved.base64) throw new Error('Could not read the cropped image');

  const jpeg = decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: true });
  return hashCardArtPlacements(jpeg.data, jpeg.width, jpeg.height);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
