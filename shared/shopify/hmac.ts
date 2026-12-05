import { hmacSha256, timingSafeEqual, toBase64, toHex } from '../crypto';

/** Verifies the X-Shopify-Hmac-Sha256 header against the RAW request body. */
export async function verifyWebhookHmac(rawBody: string, headerHmac: string | null, secret: string): Promise<boolean> {
  if (!headerHmac || !secret) return false;
  const expected = toBase64(await hmacSha256(secret, rawBody));
  return timingSafeEqual(expected, headerHmac.trim());
}

/**
 * Verifies the `hmac` query parameter Shopify adds to OAuth redirects:
 * hex HMAC of the remaining params, sorted and joined as k=v&k=v.
 */
export async function verifyOAuthQueryHmac(params: URLSearchParams, secret: string): Promise<boolean> {
  const hmac = params.get('hmac');
  if (!hmac || !secret) return false;
  const message = [...params.entries()]
    .filter(([k]) => k !== 'hmac' && k !== 'signature')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  const expected = toHex(await hmacSha256(secret, message));
  return timingSafeEqual(expected, hmac);
}

/** Only accept real myshopify.com hostnames (prevents redirect/SSRF to arbitrary hosts). */
export function isValidShopDomain(shop: string | null | undefined): shop is string {
  return typeof shop === 'string' && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop);
}

export function normalizeShopDomain(input: string): string | null {
  let s = input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!s.includes('.')) s = `${s}.myshopify.com`;
  return isValidShopDomain(s) ? s : null;
}

export const SHOPIFY_SCOPES = 'read_orders,read_fulfillments';

export function buildAuthorizeUrl(args: { shop: string; apiKey: string; redirectUri: string; state: string }): string {
  const u = new URL(`https://${args.shop}/admin/oauth/authorize`);
  u.searchParams.set('client_id', args.apiKey);
  u.searchParams.set('scope', SHOPIFY_SCOPES);
  u.searchParams.set('redirect_uri', args.redirectUri);
  u.searchParams.set('state', args.state);
  return u.toString();
}
