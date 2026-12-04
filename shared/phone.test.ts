import { describe, expect, it } from 'vitest';
import { normalizeAlgerianPhone } from './phone';

describe('normalizeAlgerianPhone', () => {
  it.each([
    ['0551234567', '+213551234567'],
    ['0661234567', '+213661234567'],
    ['0771234567', '+213771234567'],
    ['551234567', '+213551234567'],
    ['+213551234567', '+213551234567'],
    ['00213551234567', '+213551234567'],
    ['213551234567', '+213551234567'],
    ['+213 5 51 23 45 67', '+213551234567'],
    ['055-123-45-67', '+213551234567'],
    ['05.51.23.45.67', '+213551234567'],
    ['  0551234567  ', '+213551234567'],
    ['٠٥٥١٢٣٤٥٦٧', '+213551234567'],
    ['۰۶۶۱۲۳۴۵۶۷', '+213661234567'],
  ])('normalizes %s', (input, expected) => {
    const result = normalizeAlgerianPhone(input);
    expect(result).toEqual({ ok: true, e164: expected, national: `0${expected.slice(4)}` });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['abc0551234567', 'invalid_format'],
    ['055123456', 'invalid_format'], // too short
    ['05512345678', 'invalid_format'], // too long
    ['+33612345678', 'invalid_format'], // foreign number
    ['+2135512345', 'invalid_format'],
    ['021234567', 'invalid_format'], // landline is 9 digits nationally
    ['0212345678', 'invalid_prefix'], // 02 landline/other prefix
    ['0312345678', 'invalid_prefix'],
    ['0412345678', 'invalid_prefix'],
    ['0812345678', 'invalid_prefix'],
    ['+213912345678', 'invalid_prefix'],
  ])('rejects %s (%s)', (input, reason) => {
    expect(normalizeAlgerianPhone(input)).toEqual({ ok: false, reason });
  });
});
