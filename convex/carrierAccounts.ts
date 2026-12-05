import { v } from 'convex/values';
import { encryptString } from '../shared/crypto';
import { yalidineCredentialsSchema } from '../shared/carriers/yalidine';
import { internal } from './_generated/api';
import { action, internalMutation, internalQuery, query } from './_generated/server';
import { appError, requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { carrierV, encryptedV } from './validators';

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx);
    const rows = await ctx.db.query('carrierAccounts').withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId)).take(20);
    return rows.map((r) => ({ _id: r._id, carrier: r.carrier, status: r.status, updatedAt: r._creationTime }));
  },
});

/** Encrypts carrier API credentials in an action, then stores only the ciphertext. */
export const save = action({
  args: { carrier: carrierV, apiId: v.string(), apiToken: v.string() },
  handler: async (ctx, args) => {
    const creds = yalidineCredentialsSchema.safeParse({ apiId: args.apiId, apiToken: args.apiToken });
    if (!creds.success) throw appError('INVALID_INPUT', 'credentials_invalid');
    const credentials = await encryptString(JSON.stringify(creds.data), requireEnv('ENCRYPTION_KEY'));
    await ctx.runMutation(internal.carrierAccounts.store, { carrier: args.carrier, credentials });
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
