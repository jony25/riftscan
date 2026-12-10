import { cardImageUrl } from '@/utils/imageUrl';

const RIOT = 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/abc-744x1039.png?accountingTag=RB';

describe('cardImageUrl', () => {
  it('asks the CDN for the smallest width that covers the display', () => {
    expect(cardImageUrl(RIOT, 200)).toBe(`${RIOT}&w=240&fm=webp&q=80`);
    expect(cardImageUrl(RIOT, 300)).toBe(`${RIOT}&w=372&fm=webp&q=80`);
  });

  it('never asks for more than the original width', () => {
    expect(cardImageUrl(RIOT, 1100)).toBe(`${RIOT}&w=744&fm=webp&q=85`);
  });

  it('adds a query string when there is none', () => {
    expect(cardImageUrl('https://cdn.sanity.io/images/x/y/card.png', 100)).toBe(
      'https://cdn.sanity.io/images/x/y/card.png?w=240&fm=webp&q=80',
    );
  });

  it('leaves other hosts alone', () => {
    expect(cardImageUrl('https://example.com/card.png', 200)).toBe('https://example.com/card.png');
  });
});
