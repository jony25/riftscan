/** @jest-environment node */
import { parseRulesText } from '@/utils/rulesText';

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

  it('leaves unknown icons as text', () => {
    expect(parseRulesText('Gain :rb_foo: now')).toEqual([{ kind: 'text', text: 'Gain :rb_foo: now' }]);
  });

  it('plain text stays the same', () => {
    expect(parseRulesText('Draw a card.')).toEqual([{ kind: 'text', text: 'Draw a card.' }]);
  });
});
