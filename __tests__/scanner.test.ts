/** @jest-environment node */
import { matchCard } from '@/features/scanner/matching/matchCard';
import { parseCardText } from '@/features/scanner/ocr/parseCardText';
import { Stabilizer } from '@/features/scanner/stabilizer';
import type { CardMatchEntry } from '@/types/domain';
import { normalizeText } from '@/utils/normalize';

const index: CardMatchEntry[] = [
  {
    id: 'AWK-001',
    setCode: 'AWK',
    collectorNumber: '001',
    nameNormalized: normalizeText('Ember Vanguard'),
    artPhash: null,
  },
  {
    id: 'AWK-007',
    setCode: 'AWK',
    collectorNumber: '007',
    nameNormalized: normalizeText('Cinderborn Warlord'),
    artPhash: null,
  },
  {
    id: 'SHF-100a',
    setCode: 'SHF',
    collectorNumber: '100a',
    nameNormalized: normalizeText('Cinderborn Warlord'),
    artPhash: null,
  },
  {
    id: 'SHF-027',
    setCode: 'SHF',
    collectorNumber: '027',
    nameNormalized: normalizeText('Sentinel of the Bastion'),
    artPhash: null,
  },
];

describe('parseCardText', () => {
  it.each([
    ['AWK · 007/120', { setCode: 'AWK', number: '007' }],
    ['awk-7 / 120', { setCode: 'AWK', number: '007' }],
    ['SHF 100a/110', { setCode: 'SHF', number: '100a' }],
    ['AWK-OO7/12O', { setCode: 'AWK', number: '007' }],
    ['Artist: X   SHF 027/11O', { setCode: 'SHF', number: '027' }],
    ['UNL · 229*/219', { setCode: 'UNL', number: '229*' }],
    ['UNL 229★ / 219', { setCode: 'UNL', number: '229*' }],
    ['OGN · 042a/298', { setCode: 'OGN', number: '042a' }],
    ['VEN • R05a • EN', { setCode: 'VEN', number: 'r05a' }],
    ['SFD · RO6', { setCode: 'SFD', number: 'r06' }],
    ['Chaos Rune\nVEN·R05a·EN  Greg Ghielmetti', { setCode: 'VEN', number: 'r05a' }],
  ])('reads the code in %p', (text, expected) => {
    expect(parseCardText(text).code).toEqual(expected);
  });

  it('extracts name candidates ignoring noise', () => {
    const parsed = parseCardText('6\nCinderborn Warlord\nUNIT\nWhen I conquer, ready all\n7');
    expect(parsed.code).toBeNull();
    expect(parsed.nameCandidates[0]).toBe('cinderborn warlord');
    expect(parsed.nameCandidates).not.toContain('unit');
  });

  it('does not take words for a rune code', () => {
    expect(parseCardText('Rune\nRecruit Rally\nAdd R01 to your pool').code).toBeNull();
    expect(parseCardText('Chaos Rune\nVEN • R05a • EN').nameCandidates).toEqual(['chaos rune']);
  });
});

describe('matchCard', () => {
  it('prefers the exact code', () => {
    expect(matchCard(parseCardText('Ember Vanguard\nSHF 027/110'), index)).toEqual({
      cardId: 'SHF-027',
      method: 'ocr_code',
      confidence: 0.95,
    });
  });

  it('falls back to the name with imperfect OCR', () => {
    const res = matchCard(parseCardText('Ember Vanguanl'), index);
    expect(res?.cardId).toBe('AWK-001');
    expect(res?.method).toBe('ocr_name');
  });

  it('marks a name shared by several printings as ambiguous, below the asking threshold', () => {
    const res = matchCard(parseCardText('Cinderborn Warlord'), index);
    expect(res?.cardId).toBe('AWK-007');
    expect(res?.ambiguous).toBe(true);
    expect(res!.confidence).toBeLessThan(0.6);
    expect(matchCard(parseCardText('Ember Vanguard'), index)?.ambiguous).toBeUndefined();
  });

  it('joins a champion name split over two lines', () => {
    const champions: CardMatchEntry[] = [
      ...index,
      {
        id: 'OGN-040',
        setCode: 'OGN',
        collectorNumber: '040',
        nameNormalized: normalizeText('Vi - Piltover Enforcer'),
        artPhash: null,
      },
      {
        id: 'OGN-041',
        setCode: 'OGN',
        collectorNumber: '041',
        nameNormalized: normalizeText('Vi - Destructive'),
        artPhash: null,
      },
    ];
    const parsed = parseCardText('5\nVI\nPiltover Enforcer\nCHAMPION UNIT');
    expect(parsed.nameCandidates).toContain('vi piltover enforcer');
    expect(matchCard(parsed, champions)).toEqual({ cardId: 'OGN-040', method: 'ocr_name', confidence: 0.9 });
  });

  it('returns null with no match', () => {
    expect(matchCard(parseCardText('Lorem ipsum dolor'), index)).toBeNull();
  });
});

describe('Stabilizer', () => {
  it('confirms with 3 of 5 readings and tolerates misses', () => {
    const s = new Stabilizer();
    expect(s.push('A')).toBeNull();
    expect(s.push(null)).toBeNull();
    expect(s.push('B')).toBeNull();
    expect(s.push('A')).toBeNull();
    expect(s.progress()).toBeCloseTo(2 / 3);
    expect(s.push('A')).toBe('A');
    s.reset();
    expect(s.progress()).toBe(0);
  });
});
