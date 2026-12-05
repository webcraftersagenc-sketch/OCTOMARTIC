import { describe, expect, it } from 'vitest';
import { matchWilaya, WILAYAS, wilayaName } from './wilayas';

describe('WILAYAS', () => {
  it('has 69 wilayas with sequential codes and three names', () => {
    expect(WILAYAS).toHaveLength(69);
    WILAYAS.forEach((w, i) => {
      expect(w.code).toBe(i + 1);
      expect(w.nameAr).not.toBe('');
      expect(w.nameFr).not.toBe('');
      expect(w.nameEn).not.toBe('');
    });
  });
});

describe('matchWilaya', () => {
  it.each([
    ['16', 16],
    ['09', 9],
    ['DZ-31', 31],
    ['16 - Alger', 16],
    ['Alger', 16],
    ['algiers', 16],
    ['الجزائر', 16],
    ['Sétif', 19],
    ['setif', 19],
    ['Wilaya de Béjaïa', 6],
    ['bejaia', 6],
    ["M'Sila", 28],
    ['msila', 28],
    ['El Oued', 39],
    ['وهران', 31],
    ['قسنطينة', 25],
    ['58', 58],
    ['69', 69],
    ['Bou Saada', 68],
    ['بريكة', 60],
  ])('matches %s → %i', (input, code) => {
    expect(matchWilaya(input)).toBe(code);
  });

  it.each([null, undefined, '', '  ', '0', '70', '99', 'Paris'])('returns undefined for %s', (input) => {
    expect(matchWilaya(input)).toBeUndefined();
  });
});

describe('wilayaName', () => {
  it('returns the localized name', () => {
    expect(wilayaName(16, 'ar')).toBe('الجزائر');
    expect(wilayaName(16, 'fr')).toBe('Alger');
    expect(wilayaName(16, 'en')).toBe('Algiers');
  });
});
