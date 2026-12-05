import { v } from 'convex/values';
import { query } from './_generated/server';
import { requireMember } from './lib/access';

const SCAN_LIMIT = 10_000;

function top(map: Map<string, number>, n = 5): { key: string; value: number }[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key, value]) => ({ key, value }));
}

/** Aggregates over orders created in [from, to). Fine for MVP volumes; move to rollups later. */
export const summary = query({
  args: { from: v.number(), to: v.number() },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const orders = await ctx.db
      .query('orders')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId).gte('_creationTime', args.from).lt('_creationTime', args.to))
      .take(SCAN_LIMIT);

    const confirmation = { new: 0, pending: 0, confirmed: 0, cancelled: 0, no_answer: 0, postponed: 0 };
    const shipping = { not_shipped: 0, shipped: 0, in_transit: 0, out_for_delivery: 0, delivered: 0, returned: 0, failed: 0 };
    let deliveredRevenue = 0;
    let deliveredShipping = 0;
    const products = new Map<string, number>();
    const wilayas = new Map<string, number>();
    const sources = new Map<string, number>();
    const daily = new Map<string, number>();

    for (const o of orders) {
      confirmation[o.confirmationStatus]++;
      shipping[o.shippingStatus]++;
      sources.set(o.source, (sources.get(o.source) ?? 0) + 1);
      if (o.wilayaCode) wilayas.set(String(o.wilayaCode), (wilayas.get(String(o.wilayaCode)) ?? 0) + 1);
      if (o.confirmationStatus === 'confirmed') {
        for (const it of o.items) products.set(it.title, (products.get(it.title) ?? 0) + it.quantity);
      }
      if (o.shippingStatus === 'delivered') {
        deliveredRevenue += o.total;
        deliveredShipping += o.shippingFee;
        const day = new Date(o._creationTime).toISOString().slice(0, 10);
        daily.set(day, (daily.get(day) ?? 0) + o.total);
      }
    }

    const agentCounts = new Map<string, number>();
    const calls = await ctx.db
      .query('callAttempts')
      .withIndex('by_merchant_agent', (q) => q.eq('merchantId', merchantId))
      .filter((f) => f.and(f.gte(f.field('_creationTime'), args.from), f.lt(f.field('_creationTime'), args.to), f.eq(f.field('outcome'), 'confirmed')))
      .take(SCAN_LIMIT);
    for (const c of calls) agentCounts.set(c.agentId, (agentCounts.get(c.agentId) ?? 0) + 1);
    const topAgents = await Promise.all(
      top(agentCounts).map(async ({ key, value }) => {
        const id = ctx.db.normalizeId('users', key);
        const u = id ? await ctx.db.get(id) : null;
        return { key: [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || key, value };
      }),
    );

    const decided = confirmation.confirmed + confirmation.cancelled;
    const finished = shipping.delivered + shipping.returned;
    return {
      total: orders.length,
      truncated: orders.length === SCAN_LIMIT,
      confirmation,
      shipping,
      confirmationRate: decided > 0 ? confirmation.confirmed / decided : null,
      deliveryRate: finished > 0 ? shipping.delivered / finished : null,
      income: { total: deliveredRevenue, shippingCollected: deliveredShipping, net: deliveredRevenue - deliveredShipping },
      daily: [...daily.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, value]) => ({ day, value })),
      top: { products: top(products), wilayas: top(wilayas), sources: top(sources), agents: topAgents },
    };
  },
});
