/** @jest-environment node */
import { parseRulesText } from '@/utils/rulesText';

describe('parseRulesText', () => {
  it('convierte iconos y palabras clave en trozos', () => {
    expect(parseRulesText('[Accelerate] (pay :rb_energy_1::rb_rune_fury: to ready.)')).toEqual([
      { kind: 'keyword', text: 'Accelerate' },
      { kind: 'text', text: ' (pay ' },
      { kind: 'energy', value: 1 },
      { kind: 'rune', domain: 'Fury' },
      { kind: 'text', text: ' to ready.)' },
    ]);
  });

  it('reconoce fuerza, agotar y runa de cualquier dominio', () => {
    expect(parseRulesText(':rb_exhaust: +2 :rb_might: :rb_rune_rainbow:')).toEqual([
      { kind: 'exhaust' },
      { kind: 'text', text: ' +2 ' },
      { kind: 'might' },
      { kind: 'text', text: ' ' },
      { kind: 'rune', domain: null },
    ]);
  });

  it('deja como texto los iconos desconocidos', () => {
    expect(parseRulesText('Gain :rb_foo: now')).toEqual([{ kind: 'text', text: 'Gain :rb_foo: now' }]);
  });

  it('texto sin marcas queda igual', () => {
    expect(parseRulesText('Draw a card.')).toEqual([{ kind: 'text', text: 'Draw a card.' }]);
  });
});
