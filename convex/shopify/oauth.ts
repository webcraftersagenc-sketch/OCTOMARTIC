import { encryptString } from '../../shared/crypto';
import { isValidShopDomain, verifyOAuthQueryHmac } from '../../shared/shopify/hmac';
import { internal } from '../_generated/api';
import { httpAction } from '../_generated/server';
import { requireEnv } from '../lib/env';

export const SHOPIFY_API_VERSION = '2025-10';
const WEBHOOK_TOPICS = ['ORDERS_CREATE', 'ORDERS_UPDATED', 'FULFILLMENTS_CREATE'] as const;

function redirect(path: string): Response {
  return new Response(null, { status: 302, headers: { Location: `${requireEnv('SITE_URL')}${path}` } });
}

/** Step 2 of OAuth: Shopify redirects here with ?code&shop&state&hmac. */
export const callback = httpAction(async (ctx, req) => {
  const params = new URL(req.url).searchParams;
  const shop = params.get('shop');
  const code = params.get('code');
  const state = params.get('state');
  const secret = requireEnv('SHOPIFY_API_SECRET');

  if (!isValidShopDomain(shop) || !code || !state || !(await verifyOAuthQueryHmac(params, secret))) {
    return redirect('/app/sales-channels?shopify=invalid');
  }
  const merchantId = await ctx.runMutation(internal.shopify.stores.consumeState, { nonce: state, shop });
  if (!merchantId) return redirect('/app/sales-channels?shopify=expired');

  const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: requireEnv('SHOPIFY_API_KEY'), client_secret: secret, code }),
  });
  if (!tokenRes.ok) return redirect('/app/sales-channels?shopify=token_failed');
  const tokenJson: unknown = await tokenRes.json();
  const accessToken = typeof tokenJson === 'object' && tokenJson && 'access_token' in tokenJson ? String(tokenJson.access_token) : '';
  const scopes = typeof tokenJson === 'object' && tokenJson && 'scope' in tokenJson ? String(tokenJson.scope) : '';
  if (!accessToken) return redirect('/app/sales-channels?shopify=token_failed');

  const saved = await ctx.runMutation(internal.shopify.stores.saveStore, {
    merchantId,
    shop,
    accessToken: await encryptString(accessToken, requireEnv('ENCRYPTION_KEY')),
    scopes,
  });
  if (!saved.ok) return redirect(`/app/sales-channels?shopify=${saved.error}`);

  const callbackUrl = `${requireEnv('CONVEX_SITE_URL')}/shopify/webhooks`;
  for (const topic of WEBHOOK_TOPICS) {
    await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
      body: JSON.stringify({
        query: `mutation($topic: WebhookSubscriptionTopic!, $url: URL!) {
          webhookSubscriptionCreate(topic: $topic, webhookSubscription: { callbackUrl: $url, format: JSON }) {
            userErrors { field message }
          }
        }`,
        variables: { topic, url: callbackUrl },
      }),
    });
  }
  return redirect('/app/sales-channels?shopify=connected');
});
