import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { needsRotation, viewRectToPhoto } from '../geometry';
import { hashCardArt, type Region } from './phash';

/** Ancho al que se reduce el recorte de la carta antes de decodificarlo en JS. */
const CARD_DECODE_WIDTH = 192;

interface Size {
  width: number;
  height: number;
}

/**
 * Foto de cámara → pHash de la ilustración.
 * 1. Recorta la zona del marco guía (convertida de coordenadas de vista a píxeles de foto).
 * 2. La reduce a ~192 px de ancho en nativo (expo-image-manipulator) y la exporta a JPEG.
 * 3. Decodifica en JS (jpeg-js) y calcula el pHash de la ilustración con `hashCardArt`,
 *    la misma función que usa `scripts/compute-art-phash.mjs` para el catálogo.
 */
export async function hashPhotoArt(photoUri: string, view: Size, guide: Region): Promise<string> {
  const original = await ImageManipulator.manipulate(photoUri).renderAsync();
  let photo: Size = { width: original.width, height: original.height };

  const context = ImageManipulator.manipulate(photoUri);
  if (needsRotation(view, photo)) {
    // TODO(dispositivo): comprobar el sentido según la orientación EXIF de Vision Camera.
    context.rotate(90);
    photo = { width: photo.height, height: photo.width };
  }
  const cardRect = viewRectToPhoto(guide, view, photo);
  context
    .crop({ originX: cardRect.x, originY: cardRect.y, width: cardRect.width, height: cardRect.height })
    .resize({ width: CARD_DECODE_WIDTH });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.95, base64: true });
  if (!saved.base64) throw new Error('No se pudo leer la imagen recortada');

  const jpeg = decode(base64ToBytes(saved.base64), { useTArray: true, formatAsRGBA: true });
  return hashCardArt(jpeg.data, jpeg.width, jpeg.height);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
