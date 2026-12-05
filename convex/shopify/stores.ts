import { v } from 'convex/values';
import { buildAuthorizeUrl, normalizeShopDomain } from '../../shared/shopify/hmac';
import { randomToken } from '../../shared/crypto';
import { internal } from '../_generated/api';
import { action, internalMutation, mutation, query } from '../_generated/server';
import { appError, getOwned, requireMember } from '../lib/access';
import { requireEnv } from '../lib/env';
import { encryptedV } from '../validators';

const STATE_TTL_MS = 10 * 60_000;

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const stores = await ctx.db.query('shopifyStores').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(50);
    // Never return the encrypted token to the client.
    return stores.map((s) => ({ _id: s._id, shopDomain: s.shopDomain, status: s.status, connectedAt: s._creationTime }));
  },
});

/** Step 1 of OAuth: returns the Shopify authorize URL. The state nonce is created in an action (secure randomness). */
export const startInstall = action({
  args: { shop: v.string() },
  handler: async (ctx, args): Promise<{ url: string }> => {
    const shop = normalizeShopDomain(args.shop);
    if (!shop) throw appError('INVALID_INPUT', 'shop_invalid');
    const nonce = randomToken();
    await ctx.runMutation(internal.shopify.stores.createState, { shop, nonce });
    return {
      url: buildAuthorizeUrl({
        shop,
        apiKey: requireEnv('SHOPIFY_API_KEY'),
        redirectUri: `${requireEnv('CONVEX_SITE_URL')}/shopify/callback`,
        state: nonce,
      }),
    };
  },
});

export const createState = internalMutation({
  args: { shop: v.string(), nonce: v.string() },
  handler: async (ctx, args) => {
    // Auth identity is propagated from the calling action.
    const { merchantId } = await requireMember(ctx, 'manager');
    await ctx.db.insert('oauthStates', { nonce: args.nonce, merchantId, shopDomain: args.shop, expiresAt: Date.now() + STATE_TTL_MS });
    return null;
  },
});

/** One-time use: returns the merchant that started the install, or null if invalid/expired. */
export const consumeState = internalMutation({
  args: { nonce: v.string(), shop: v.string() },
  handler: async (ctx, args) => {
    const state = await ctx.db.query('oauthStates').withIndex('by_nonce', (q) => q.eq('nonce', args.nonce)).unique();
    if (!state) return null;
    await ctx.db.delete(state._id);
    if (state.expiresAt < Date.now() || state.shopDomain !== args.shop) return null;
    return state.merchantId;
  },
});

export const saveStore = internalMutation({
  args: { merchantId: v.id('merchants'), shop: v.string(), accessToken: encryptedV, scopes: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query('shopifyStores').withIndex('by_shop_domain', (q) => q.eq('shopDomain', args.shop)).unique();
    if (existing && existing.merchantId !== args.merchantId && existing.status === 'active') {
      return { ok: false as const, error: 'shop_connected_elsewhere' };
    }
    if (existing) {
      await ctx.db.patch(existing._id, { merchantId: args.merchantId, accessToken: args.accessToken, scopes: args.scopes, status: 'active' });
      return { ok: true as const, storeId: existing._id };
    }
    const storeId = await ctx.db.insert('shopifyStores', {
      merchantId: args.merchantId,
      shopDomain: args.shop,
      accessToken: args.accessToken,
      scopes: args.scopes,
      status: 'active',
    });
    return { ok: true as const, storeId };
  },
});

export const disconnect = mutation({
  args: { storeId: v.id('shopifyStores') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const store = await getOwned(ctx, merchantId, args.storeId);
    await ctx.db.patch(store._id, { status: 'disconnected' });
    return null;
  },
});
