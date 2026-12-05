import { v } from 'convex/values';
import type { Id } from './_generated/dataModel';
import { query } from './_generated/server';
import { requireMember } from './lib/access';

const MAX_ROWS = 5000;

/**
 * The store's real confirmation and delivery numbers since `since` (sent by the client,
 * rounded, so the query stays cacheable). Feeds the finance calculators.
 */
export const realRates = query({
  args: { since: v.number() },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const orders = await ctx.db
      .query('orders')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId).gte('_creationTime', args.since))
      .take(MAX_ROWS);
    const confirmation: Record<string, number> = {};
    for (const o of orders) confirmation[o.confirmationStatus] = (confirmation[o.confirmationStatus] ?? 0) + 1;

    const shipments = await ctx.db
      .query('shipments')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId).gte('_creationTime', args.since))
      .take(MAX_ROWS);
    const shipping: Record<string, number> = {};
    const byCarrier: Record<string, { total: number; delivered: number; returned: number }> = {};
    const byWilaya: Record<number, { total: number; delivered: number; returned: number }> = {};
    const orderWilaya = new Map(orders.map((o) => [o._id, o.wilayaCode]));
    for (const s of shipments) {
      shipping[s.status] = (shipping[s.status] ?? 0) + 1;
      const c = (byCarrier[s.carrier] ??= { total: 0, delivered: 0, returned: 0 });
      c.total++;
      if (s.status === 'delivered') c.delivered++;
      if (s.status === 'returned' || s.status === 'failed') c.returned++;
      const wilaya = orderWilaya.has(s.orderId) ? orderWilaya.get(s.orderId) : (await ctx.db.get(s.orderId))?.wilayaCode;
      if (wilaya) {
        const w = (byWilaya[wilaya] ??= { total: 0, delivered: 0, returned: 0 });
        w.total++;
        if (s.status === 'delivered') w.delivered++;
        if (s.status === 'returned' || s.status === 'failed') w.returned++;
      }
    }

    const attempts = await ctx.db
      .query('callAttempts')
      .withIndex('by_merchant_agent', (q) => q.eq('merchantId', merchantId))
      .order('desc')
      .take(MAX_ROWS);
    const agents = new Map<Id<'users'>, { calls: number; confirmed: number; cancelled: number }>();
    for (const a of attempts) {
      if (a._creationTime < args.since) continue;
      let row = agents.get(a.agentId);
      if (!row) {
        row = { calls: 0, confirmed: 0, cancelled: 0 };
        agents.set(a.agentId, row);
      }
      row.calls++;
      if (a.outcome === 'confirmed') row.confirmed++;
      if (a.outcome === 'cancelled' || a.outcome === 'wrong_number') row.cancelled++;
    }
    const agentRows = await Promise.all(
      [...agents].map(async ([id, r]) => {
        const user = await ctx.db.get(id);
        return { name: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || '—', ...r };
      }),
    );

    return {
      orders: orders.length,
      confirmation,
      shipments: shipments.length,
      shipping,
      byCarrier: Object.entries(byCarrier).map(([carrier, r]) => ({ carrier, ...r })),
      byWilaya: Object.entries(byWilaya).map(([code, r]) => ({ wilayaCode: Number(code), ...r })),
      agents: agentRows.sort((a, b) => b.confirmed - a.confirmed),
      truncated: orders.length === MAX_ROWS || shipments.length === MAX_ROWS,
    };
  },
});
