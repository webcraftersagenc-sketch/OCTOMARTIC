import { createHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decryptString, encryptString, hmacSha256, timingSafeEqual, toBase64, toHex } from './crypto';

const key = randomBytes(32).toString('base64');

describe('encryptString / decryptString', () => {
  it('round-trips and uses a fresh IV each time', async () => {
    const a = await encryptString('shpat_secret', key);
    const b = await encryptString('shpat_secret', key);
    expect(a.ciphertext).not.toContain('shpat');
    expect(a.iv).not.toBe(b.iv);
    expect(await decryptString(a, key)).toBe('shpat_secret');
  });
  it('fails with the wrong key', async () => {
    const enc = await encryptString('x', key);
    await expect(decryptString(enc, randomBytes(32).toString('base64'))).rejects.toThrow();
  });
  it('fails if ciphertext is tampered with', async () => {
    const enc = await encryptString('hello world', key);
    const bytes = Buffer.from(enc.ciphertext, 'base64');
    bytes[0] = (bytes[0] ?? 0) ^ 1;
    await expect(decryptString({ ...enc, ciphertext: bytes.toString('base64') }, key)).rejects.toThrow();
  });
  it('rejects keys that are not 32 bytes', async () => {
    await expect(encryptString('x', randomBytes(16).toString('base64'))).rejects.toThrow(/32 bytes/);
  });
});

describe('hmacSha256', () => {
  it('matches Node crypto', async () => {
    const mac = await hmacSha256('secret', 'body');
    expect(toBase64(mac)).toBe(createHmac('sha256', 'secret').update('body').digest('base64'));
    expect(toHex(mac)).toBe(createHmac('sha256', 'secret').update('body').digest('hex'));
  });
});

describe('timingSafeEqual', () => {
  it('compares strings', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });
});
