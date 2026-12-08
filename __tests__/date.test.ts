import { daysBetween, formatShortDate } from '@/utils/date';

describe('formatShortDate', () => {
  it('formats ISO dates in English', () => {
    expect(formatShortDate('2026-12-08', true, 'en')).toBe('Dec 8, 2026');
    expect(formatShortDate('2026-01-31T10:00:00Z', false, 'en')).toBe('Jan 31');
  });
  it('formats ISO dates in Spanish', () => {
    expect(formatShortDate('2026-12-08', true, 'es')).toBe('8 dic 2026');
    expect(formatShortDate('2026-01-31T10:00:00Z', false, 'es')).toBe('31 ene');
  });
  it('returns an empty string for invalid dates', () => {
    expect(formatShortDate(null)).toBe('');
    expect(formatShortDate('yesterday')).toBe('');
    expect(formatShortDate('2026-13-01')).toBe('');
  });
  it('counts days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7);
    expect(daysBetween('2026-12-08', '2026-12-08T23:00:00Z')).toBe(0);
  });
});
