/**
 * Algerian mobile phone normalization.
 * Valid mobile numbers: national 0[5|6|7]XXXXXXXX → +213[5|6|7]XXXXXXXX.
 */

export type PhoneResult =
  | { ok: true; e164: string; national: string }
  | { ok: false; reason: 'empty' | 'invalid_format' | 'invalid_prefix' };

const MOBILE_PREFIXES = new Set(['5', '6', '7']);

/** Converts Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to ASCII. */
function toAsciiDigits(input: string): string {
  return input.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const base = code >= 0x06f0 ? 0x06f0 : 0x0660;
    return String(code - base);
  });
}

export function normalizeAlgerianPhone(raw: string): PhoneResult {
  const ascii = toAsciiDigits(raw).trim();
  if (ascii === '') return { ok: false, reason: 'empty' };

  // Allow only digits, a single leading "+", and common separators.
  if (!/^\+?[\d\s\-.()]+$/.test(ascii)) return { ok: false, reason: 'invalid_format' };

  const hasPlus = ascii.startsWith('+');
  let digits = ascii.replace(/\D/g, '');

  if (digits.startsWith('00213')) digits = digits.slice(5);
  else if (digits.startsWith('213') && (hasPlus || digits.length === 12)) digits = digits.slice(3);
  else if (hasPlus) return { ok: false, reason: 'invalid_format' }; // foreign country code
  else if (digits.startsWith('0')) digits = digits.slice(1);

  if (digits.length !== 9) return { ok: false, reason: 'invalid_format' };
  if (!MOBILE_PREFIXES.has(digits.charAt(0))) return { ok: false, reason: 'invalid_prefix' };

  return { ok: true, e164: `+213${digits}`, national: `0${digits}` };
}

export function isValidAlgerianMobile(raw: string): boolean {
  return normalizeAlgerianPhone(raw).ok;
}
