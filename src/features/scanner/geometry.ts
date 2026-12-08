import { CARD_ASPECT_RATIO } from '@/theme/dimensions';

import type { Region } from './phash/phash';

/** Fraction of the view width taken by the guide frame. */
export const GUIDE_WIDTH_RATIO = 0.8;
/** Minimum margin above the frame and upward offset (leaves room for the status text). */
const GUIDE_TOP_MIN = 32;
const GUIDE_LIFT = 32;

/** Guide frame rectangle inside the camera view (in points). */
export function guideFrame(viewWidth: number, viewHeight: number): Region {
  let width = viewWidth * GUIDE_WIDTH_RATIO;
  let height = width / CARD_ASPECT_RATIO;
  // On very wide screens the frame can't overflow at the bottom.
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
 * Converts a view rectangle to photo pixels, assuming the preview uses
 * `resizeMode="cover"` (the photo scales to cover the view and is cropped
 * around the center). The photo must already be in the same orientation as the view.
 * The result is clamped to the photo bounds.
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

/** The photo is rotated relative to the view (one landscape and the other portrait). */
export function needsRotation(view: { width: number; height: number }, photo: { width: number; height: number }) {
  return view.width < view.height !== photo.width < photo.height;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
