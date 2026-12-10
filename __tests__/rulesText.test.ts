/** @jest-environment node */
import { parseRulesText, RULES_ICON_URLS, rulesIconUrl } from '@/utils/rulesText';

describe('parseRulesText', () => {
  it('turns icons and keywords into chunks', () => {
    expect(parseRulesText('[Accelerate] (pay :rb_energy_1::rb_rune_fury: to ready.)')).toEqual([
      { kind: 'keyword', text: 'Accelerate' },
      { kind: 'text', text: ' (pay ' },
      { kind: 'energy', value: 1 },
      { kind: 'rune', domain: 'Fury' },
      { kind: 'text', text: ' to ready.)' },
    ]);
  });

  it('recognizes might, exhaust and any-domain rune', () => {
    expect(parseRulesText(':rb_exhaust: +2 :rb_might: :rb_rune_rainbow:')).toEqual([
      { kind: 'exhaust' },
      { kind: 'text', text: ' +2 ' },
      { kind: 'might' },
      { kind: 'text', text: ' ' },
      { kind: 'rune', domain: null },
    ]);
  });

  it('reads keywords with numbers or hyphens and the arrow after a keyword', () => {
    expect(parseRulesText('[Empowered][>] I have [Assault 2] and [Quick-Draw]. [>>]')).toEqual([
      { kind: 'keyword', text: 'Empowered', arrow: true },
      { kind: 'text', text: ' I have ' },
      { kind: 'keyword', text: 'Assault 2' },
      { kind: 'text', text: ' and ' },
      { kind: 'keyword', text: 'Quick-Draw' },
      { kind: 'text', text: '. ▸' },
    ]);
  });

  it('leaves unknown icons as text', () => {
    expect(parseRulesText('Gain :rb_foo: now')).toEqual([{ kind: 'text', text: 'Gain :rb_foo: now' }]);
  });

  it('plain text stays the same', () => {
    expect(parseRulesText('Draw a card.')).toEqual([{ kind: 'text', text: 'Draw a card.' }]);
  });
});

describe('rulesIconUrl', () => {
  const glyph = (name: string) =>
    `https://assetcdn.rgpub.io/public/live/riot-shared/player-experiences/riot-glyphs/rb/latest/${name}.svg`;

  it("points icons to Riot's official glyphs", () => {
    expect(rulesIconUrl({ kind: 'energy', value: 2 })).toBe(glyph('energy_2'));
    expect(rulesIconUrl({ kind: 'rune', domain: 'Chaos' })).toBe(glyph('rune_chaos'));
    expect(rulesIconUrl({ kind: 'rune', domain: null })).toBe(glyph('rune_rainbow'));
    expect(rulesIconUrl({ kind: 'might' })).toBe(glyph('might'));
    expect(rulesIconUrl({ kind: 'exhaust' })).toBe(glyph('exhaust'));
  });

  it('has no glyph for text or energy above 12', () => {
    expect(rulesIconUrl({ kind: 'text', text: 'Draw' })).toBeNull();
    expect(rulesIconUrl({ kind: 'keyword', text: 'Tank' })).toBeNull();
    expect(rulesIconUrl({ kind: 'energy', value: 13 })).toBeNull();
  });

  it('lists every glyph once for caching', () => {
    expect(RULES_ICON_URLS).toHaveLength(13 + 7 + 2);
    expect(new Set(RULES_ICON_URLS).size).toBe(RULES_ICON_URLS.length);
    expect(RULES_ICON_URLS).toContain(glyph('energy_12'));
    expect(RULES_ICON_URLS).toContain(glyph('rune_rainbow'));
  });
});
