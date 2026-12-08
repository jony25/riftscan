/** @jest-environment node */
import { detectLanguage, stringsFor } from '@/i18n';
import { formatCents, formatChange } from '@/utils/currency';

describe('i18n', () => {
  it('uses Spanish for Spanish locales and English otherwise', () => {
    expect(detectLanguage('es-ES')).toBe('es');
    expect(detectLanguage('es_MX')).toBe('es');
    expect(detectLanguage('es')).toBe('es');
    expect(detectLanguage('en-US')).toBe('en');
    expect(detectLanguage('fr-FR')).toBe('en');
    expect(detectLanguage('est')).toBe('en');
    expect(detectLanguage(undefined)).toBe('en');
  });
  it('has plural helpers in both languages', () => {
    expect(stringsFor('en').common.cards(1)).toBe('card');
    expect(stringsFor('es').common.cards(2)).toBe('cartas');
  });
  it('formats prices and changes per language', () => {
    expect(formatCents(1234, 'en')).toBe('$12.34');
    expect(formatChange(0.5, 'en')).toBe('+50%');
    expect(formatChange(-0.085, 'es')).toBe('−8,5 %');
  });
});
