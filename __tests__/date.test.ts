import { daysBetween, formatShortDate } from '@/utils/date';

describe('formatShortDate', () => {
  it('formatea fechas ISO en español', () => {
    expect(formatShortDate('2026-12-08')).toBe('8 dic 2026');
    expect(formatShortDate('2026-01-31T10:00:00Z', false)).toBe('31 ene');
  });
  it('devuelve cadena vacía si la fecha no es válida', () => {
    expect(formatShortDate(null)).toBe('');
    expect(formatShortDate('ayer')).toBe('');
    expect(formatShortDate('2026-13-01')).toBe('');
  });
  it('cuenta días entre fechas', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-08T23:00:00Z')).toBe(0);
  });
});
