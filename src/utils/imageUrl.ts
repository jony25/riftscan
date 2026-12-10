/** Widths (px) requested from the image CDN: thumbnails for grids, the full card for its page. */
const WIDTHS = [240, 372, 744] as const;

/**
 * Card image URL sized for `widthPx` physical pixels. Riot's card images are served by a
 * Sanity CDN that resizes and re-encodes on request: a 240 px WebP thumbnail is ~16 KB
 * instead of the ~860 KB original PNG, so grids scroll smoothly and use far less data.
 * Other URLs are returned unchanged.
 */
export function cardImageUrl(url: string, widthPx: number): string {
  if (!url.includes('/sanity/images/') && !url.includes('cdn.sanity.io/')) return url;
  const width = WIDTHS.find((w) => w >= widthPx) ?? WIDTHS[WIDTHS.length - 1];
  const quality = width >= 744 ? 85 : 80;
  return `${url}${url.includes('?') ? '&' : '?'}w=${width}&fm=webp&q=${quality}`;
}
