import { describe, expect, it } from 'vitest';
import { canEncode128, CODE128_PATTERNS, code128Values, code128Widths } from './barcode';

describe('code 128', () => {
  it('has 107 patterns of 11 modules (stop has 13)', () => {
    expect(CODE128_PATTERNS).toHaveLength(107);
    CODE128_PATTERNS.forEach((p, i) => {
      const sum = [...p].reduce((s, d) => s + Number(d), 0);
      expect(sum, `pattern ${i}`).toBe(i === 106 ? 13 : 11);
    });
    expect(new Set(CODE128_PATTERNS).size).toBe(107);
  });

  it('computes the reference checksum', () => {
    // (104 + 48·1 + 42·2 + 42·3 + 17·4 + 18·5 + 19·6 + 35·7) mod 103 = 879 mod 103 = 55
    expect(code128Values('PJJ123C').at(-2)).toBe(55);
  });

  it('starts with start-B and ends with stop', () => {
    const v = code128Values('YAL-123');
    expect(v[0]).toBe(104);
    expect(v.at(-1)).toBe(106);
    expect(code128Widths('A')).toHaveLength(6 * 3 + 7);
  });

  it('refuses text it cannot encode', () => {
    expect(canEncode128('ABC 123')).toBe(true);
    expect(canEncode128('طلبية')).toBe(false);
    expect(canEncode128('')).toBe(false);
  });
});
