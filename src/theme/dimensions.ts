/** Standard TCG card proportion, 63 × 88 mm (width / height). */
export const CARD_ASPECT_RATIO = 63 / 88;

/** Corner radius of a card drawn `width` wide: real cards round theirs at ~3 mm of 63. */
export function cardCornerRadius(width: number): number {
  return Math.max(4, Math.round(width * 0.045));
}
