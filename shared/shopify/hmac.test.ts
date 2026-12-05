import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildAuthorizeUrl, normalizeShopDomain, verifyOAuthQueryHmac, verifyWebhookHmac } from './hmac';

const secret = 'shpss_test';
const body = '{"id":123,"note":"مرحبا"}';
const sign = (b: string) => createHmac('sha256', secret).update(b, 'utf8').digest('base64');

describe('verifyWebhookHmac', () => {
  it('accepts a valid signature over the raw body (incl. UTF-8)', async () => {
    expect(await verifyWebhookHmac(body, sign(body), secret)).toBe(true);
  });
  it('rejects a modified body', async () => {
    expect(await verifyWebhookHmac(body + ' ', sign(body), secret)).toBe(false);
  });
  it('rejects re-serialized JSON (must use raw body)', async () => {
    const reserialized = JSON.stringify(JSON.parse(body), null, 2);
    expect(await verifyWebhookHmac(reserialized, sign(body), secret)).toBe(false);
  });
  it('rejects missing header or secret', async () => {
    expect(await verifyWebhookHmac(body, null, secret)).toBe(false);
    expect(await verifyWebhookHmac(body, sign(body), '')).toBe(false);
  });
  it('rejects the wrong secret', async () => {
    expect(await verifyWebhookHmac(body, createHmac('sha256', 'other').update(body).digest('base64'), secret)).toBe(false);
  });
});

describe('verifyOAuthQueryHmac', () => {
  const params = { code: 'abc', shop: 'demo.myshopify.com', state: 'xyz', timestamp: '1700000000' };
  const message = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  const hmac = createHmac('sha256', secret).update(message).digest('hex');

  it('accepts a valid query regardless of param order', async () => {
    const q = new URLSearchParams({ state: 'xyz', hmac, shop: 'demo.myshopify.com', timestamp: '1700000000', code: 'abc' });
    expect(await verifyOAuthQueryHmac(q, secret)).toBe(true);
  });
  it('rejects tampered params', async () => {
    const q = new URLSearchParams({ ...params, shop: 'evil.myshopify.com', hmac });
    expect(await verifyOAuthQueryHmac(q, secret)).toBe(false);
  });
});

describe('normalizeShopDomain', () => {
  it.each([
    ['demo', 'demo.myshopify.com'],
    ['Demo-Store.myshopify.com', 'demo-store.myshopify.com'],
    ['https://demo.myshopify.com/admin', 'demo.myshopify.com'],
  ])('%s → %s', (input, out) => expect(normalizeShopDomain(input)).toBe(out));
  it.each(['evil.com', 'demo.myshopify.com.evil.com', '-x.myshopify.com', ''])('rejects %s', (input) =>
    expect(normalizeShopDomain(input)).toBeNull(),
  );
});

describe('buildAuthorizeUrl', () => {
  it('builds the authorize URL', () => {
    const u = new URL(buildAuthorizeUrl({ shop: 'demo.myshopify.com', apiKey: 'k', redirectUri: 'https://x.site/cb', state: 's' }));
    expect(u.origin).toBe('https://demo.myshopify.com');
    expect(u.searchParams.get('state')).toBe('s');
    expect(u.searchParams.get('redirect_uri')).toBe('https://x.site/cb');
  });
});
