/**
 * AES-256-GCM encryption for credentials at rest. Works in Convex (V8) and Node via Web Crypto.
 * The key is 32 random bytes, base64-encoded, from the ENCRYPTION_KEY environment variable.
 */
export interface Encrypted {
  iv: string;
  ciphertext: string;
  keyVersion: number;
}

export const CURRENT_KEY_VERSION = 1;

function b64encode(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64decode(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function importKey(base64Key: string): Promise<CryptoKey> {
  const raw = b64decode(base64Key);
  if (raw.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes (base64)');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptString(plaintext: string, base64Key: string): Promise<Encrypted> {
  const key = await importKey(base64Key);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext));
  return { iv: b64encode(iv), ciphertext: b64encode(new Uint8Array(ct)), keyVersion: CURRENT_KEY_VERSION };
}

export async function decryptString(data: Encrypted, base64Key: string): Promise<string> {
  if (data.keyVersion !== CURRENT_KEY_VERSION) throw new Error(`Unsupported key version ${data.keyVersion}`);
  const key = await importKey(base64Key);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64decode(data.iv) }, key, b64decode(data.ciphertext));
  return new TextDecoder().decode(pt);
}

/** Constant-time string comparison (for signatures). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
}

export function toBase64(bytes: Uint8Array): string {
  return b64encode(bytes);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(message: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(message))));
}

export function randomToken(bytes = 32): string {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}
