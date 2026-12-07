import { CARD_ASPECT_RATIO } from '@/theme/dimensions';

import type { Region } from './phash/phash';

/** Fracción del ancho de la vista que ocupa el marco guía. */
export const GUIDE_WIDTH_RATIO = 0.8;
/** Margen mínimo arriba del marco y desplazamiento hacia arriba (deja sitio al texto de estado). */
const GUIDE_TOP_MIN = 32;
const GUIDE_LIFT = 32;

/** Rectángulo del marco guía dentro de la vista de cámara (en puntos). */
export function guideFrame(viewWidth: number, viewHeight: number): Region {
  let width = viewWidth * GUIDE_WIDTH_RATIO;
  let height = width / CARD_ASPECT_RATIO;
  // En pantallas muy apaisadas el marco no puede salirse por abajo.
  const maxHeight = viewHeight - GUIDE_TOP_MIN * 2;
  if (height > maxHeight && maxHeight > 0) {
    height = maxHeight;
    width = height * CARD_ASPECT_RATIO;
  }
  const y = Math.max(GUIDE_TOP_MIN, (viewHeight - height) / 2 - GUIDE_LIFT);
  const x = (viewWidth - width) / 2;
  return { x, y, width, height };
}

/**
 * Convierte un rectángulo de la vista a píxeles de la foto, suponiendo que la
 * previsualización usa `resizeMode="cover"` (la foto escala hasta cubrir la vista y se
 * recorta por el centro). La foto debe estar ya en la misma orientación que la vista.
 * El resultado se recorta a los límites de la foto.
 */
export function viewRectToPhoto(
  rect: Region,
  view: { width: number; height: number },
  photo: { width: number; height: number },
): Region {
  const scale = Math.max(view.width / photo.width, view.height / photo.height);
  const offsetX = (photo.width * scale - view.width) / 2;
  const offsetY = (photo.height * scale - view.height) / 2;

  const x0 = clamp((rect.x + offsetX) / scale, 0, photo.width);
  const y0 = clamp((rect.y + offsetY) / scale, 0, photo.height);
  const x1 = clamp((rect.x + rect.width + offsetX) / scale, 0, photo.width);
  const y1 = clamp((rect.y + rect.height + offsetY) / scale, 0, photo.height);
  return {
    x: Math.floor(x0),
    y: Math.floor(y0),
    width: Math.max(1, Math.floor(x1 - x0)),
    height: Math.max(1, Math.floor(y1 - y0)),
  };
}

/** La foto está girada respecto a la vista (una apaisada y la otra vertical). */
export function needsRotation(view: { width: number; height: number }, photo: { width: number; height: number }) {
  return view.width < view.height !== photo.width < photo.height;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
