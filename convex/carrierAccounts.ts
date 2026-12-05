import { v } from 'convex/values';
import { encryptString } from '../shared/crypto';
import { getCarrier } from '../shared/carriers/registry';
import { internal } from './_generated/api';
import { action, internalMutation, internalQuery, mutation, query } from './_generated/server';
import { appError, getOwned, requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { carrierV, encryptedV } from './validators';

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx);
    const rows = await ctx.db.query('carrierAccounts').withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId)).take(200);
    // Never return credentials, even encrypted.
    return rows.map((r) => ({ _id: r._id, carrier: r.carrier, status: r.status, updatedAt: r._creationTime }));
  },
});

/**
 * Validates credentials with the company's platform schema, encrypts them in an action
 * (key from env only), then stores only the ciphertext.
 */
export const save = action({
  args: { carrier: carrierV, credentials: v.record(v.string(), v.string()) },
  handler: async (ctx, args) => {
    const carrier = getCarrier(args.carrier);
    if (!carrier) throw appError('INVALID_INPUT', 'carrier_unknown');
    let creds: unknown;
    try {
      creds = carrier.adapter.parseCredentials(args.credentials);
    } catch {
      throw appError('INVALID_INPUT', 'credentials_invalid');
    }
    const credentials = await encryptString(JSON.stringify(creds), requireEnv('ENCRYPTION_KEY'));
    const merchantId = await ctx.runMutation(internal.carrierAccounts.store, { carrier: args.carrier, credentials });
    // Bring in the parcels the merchant already has at this company.
    await ctx.scheduler.runAfter(0, internal.carrierImport.importForMerchant, { merchantId, carrier: args.carrier });
    await ctx.scheduler.runAfter(0, internal.carrierFees.refreshForMerchant, { merchantId, carrier: args.carrier });
    return null;
  },
});

export const store = internalMutation({
  args: { carrier: carrierV, credentials: encryptedV },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const existing = await ctx.db
      .query('carrierAccounts')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId).eq('carrier', args.carrier))
      .unique();
    if (existing) await ctx.db.patch(existing._id, { credentials: args.credentials, status: 'active' });
    else await ctx.db.insert('carrierAccounts', { merchantId, carrier: args.carrier, credentials: args.credentials, status: 'active' });
    return merchantId;
  },
});

export const remove = mutation({
  args: { accountId: v.id('carrierAccounts') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const account = await getOwned(ctx, merchantId, args.accountId);
    await ctx.db.delete(account._id);
    // Its price list goes with it.
    const fees = await ctx.db
      .query('carrierFees')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId).eq('carrier', account.carrier))
      .unique();
    if (fees) await ctx.db.delete(fees._id);
    return null;
  },
});

export const getEncrypted = internalQuery({
  args: { merchantId: v.id('merchants'), carrier: carrierV },
  handler: async (ctx, args) =>
    ctx.db
      .query('carrierAccounts')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', args.merchantId).eq('carrier', args.carrier))
      .unique(),
});

export const markInvalid = internalMutation({
  args: { accountId: v.id('carrierAccounts') },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.accountId, { status: 'invalid' });
    return null;
  },
});
