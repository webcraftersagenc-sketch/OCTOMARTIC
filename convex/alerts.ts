import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { getOwned, requireMember } from './lib/access';

export const unseen = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx);
    const rows = await ctx.db
      .query('alerts')
      .withIndex('by_merchant_unseen', (q) => q.eq('merchantId', merchantId).eq('seenAt', undefined))
      .order('desc')
      .take(50);
    return Promise.all(
      rows.map(async (a) => {
        const order = a.orderId ? await ctx.db.get(a.orderId) : null;
        return { _id: a._id, type: a.type, createdAt: a._creationTime, orderId: a.orderId, orderName: order?.externalName ?? null };
      }),
    );
  },
});

export const markSeen = mutation({
  args: { alertId: v.id('alerts') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx);
    const a = await getOwned(ctx, merchantId, args.alertId);
    await ctx.db.patch(a._id, { seenAt: Date.now() });
    return null;
  },
});
