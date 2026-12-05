import { v } from 'convex/values';
import { decryptString } from '../shared/crypto';
import { canFetchFees, ecotrackFees, yalidineFees, type WilayaFee } from '../shared/carriers/fees';
import type { EcotrackCredentials } from '../shared/carriers/platforms/ecotrack';
import type { YalidineCredentials } from '../shared/carriers/platforms/yalidine';
import { getCarrier } from '../shared/carriers/registry';
import { CarrierError } from '../shared/carriers/types';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action, internalAction, internalMutation, internalQuery, query, type ActionCtx } from './_generated/server';
import { requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { carrierV } from './validators';

const feeV = v.object({ wilayaCode: v.number(), home: v.union(v.number(), v.null()), stopdesk: v.union(v.number(), v.null()), returnFee: v.union(v.number(), v.null()) });

/** Price lists of the merchant's carriers (announced prices). */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx);
    const rows = await ctx.db
      .query('carrierFees')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId))
      .take(100);
    return rows.map((r) => ({ carrier: r.carrier, fees: r.fees, fetchedAt: r.fetchedAt, lastError: r.lastError ?? null }));
  },
});

/**
 * What carriers really charged and how they performed, per carrier and wilaya,
 * from the merchant's latest shipments.
 */
export const real = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const LIMIT = 3000;
    const shipments = await ctx.db
      .query('shipments')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .order('desc')
      .take(LIMIT);
    type Cell = { carrier: string; wilayaCode: number; deliveryType: 'home' | 'stopdesk'; parcels: number; delivered: number; returned: number; feeSum: number; feeCount: number };
    const cells = new Map<string, Cell>();
    for (const s of shipments) {
      const order = await ctx.db.get(s.orderId);
      if (!order?.wilayaCode) continue;
      const key = `${s.carrier}|${order.wilayaCode}|${order.deliveryType}`;
      let c = cells.get(key);
      if (!c) {
        c = { carrier: s.carrier, wilayaCode: order.wilayaCode, deliveryType: order.deliveryType, parcels: 0, delivered: 0, returned: 0, feeSum: 0, feeCount: 0 };
        cells.set(key, c);
      }
      c.parcels++;
      if (s.status === 'delivered') c.delivered++;
      if (s.status === 'returned' || s.status === 'failed') c.returned++;
      if (s.carrierFee !== undefined && s.carrierFee > 0) {
        c.feeSum += s.carrierFee;
        c.feeCount++;
      }
    }
    return {
      rows: [...cells.values()].map(({ feeSum, feeCount, ...c }) => ({ ...c, avgFee: feeCount ? Math.round(feeSum / feeCount) : null, feeCount })),
      truncated: shipments.length === LIMIT,
    };
  },
});

export const feeContext = internalQuery({
  args: { merchantId: v.id('merchants'), carrier: carrierV },
  handler: async (ctx, args) => {
    const [account, merchant] = await Promise.all([
      ctx.db
        .query('carrierAccounts')
        .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', args.merchantId).eq('carrier', args.carrier))
        .unique(),
      ctx.db.get(args.merchantId),
    ]);
    return { account, originWilayaCode: merchant?.settings.originWilayaCode ?? null };
  },
});

export const save = internalMutation({
  args: { merchantId: v.id('merchants'), carrier: carrierV, fees: v.optional(v.array(feeV)), error: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('carrierFees')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', args.merchantId).eq('carrier', args.carrier))
      .unique();
    if (args.fees) {
      const doc = { fees: args.fees, fetchedAt: Date.now(), lastError: undefined };
      if (existing) await ctx.db.patch(existing._id, doc);
      else await ctx.db.insert('carrierFees', { merchantId: args.merchantId, carrier: args.carrier, ...doc });
    } else if (existing) {
      // Keep the last good price list; just record why the refresh failed.
      await ctx.db.patch(existing._id, { lastError: args.error });
    } else {
      await ctx.db.insert('carrierFees', { merchantId: args.merchantId, carrier: args.carrier, fees: [], fetchedAt: Date.now(), lastError: args.error });
    }
    return null;
  },
});

type FeeResult = { ok: true; count: number } | { ok: false; error: string };

async function refreshFees(ctx: ActionCtx, merchantId: Id<'merchants'>, carrierId: string): Promise<FeeResult> {
  const carrier = getCarrier(carrierId);
  if (!carrier || !canFetchFees(carrier.info.platform)) return { ok: false, error: 'fees_unsupported' };
  const { account, originWilayaCode } = await ctx.runQuery(internal.carrierFees.feeContext, { merchantId, carrier: carrierId });
  if (!account) return { ok: false, error: 'no_active_credentials' };
  const fail = async (error: string): Promise<FeeResult> => {
    await ctx.runMutation(internal.carrierFees.save, { merchantId, carrier: carrierId, error });
    return { ok: false, error };
  };
  let fees: WilayaFee[];
  try {
    const creds = carrier.adapter.parseCredentials(JSON.parse(await decryptString(account.credentials, requireEnv('ENCRYPTION_KEY'))));
    const opts = { baseUrl: carrier.info.baseUrl, fetchFn: fetch };
    if (carrier.info.platform === 'ecotrack') {
      fees = await ecotrackFees(creds as EcotrackCredentials, opts);
    } else {
      // Yalidine prices depend on where parcels leave from.
      if (!originWilayaCode) return await fail('origin_required');
      fees = await yalidineFees(creds as YalidineCredentials, { ...opts, fromWilaya: originWilayaCode });
    }
  } catch (e) {
    if (e instanceof CarrierError && e.kind === 'auth') return await fail('carrier_auth');
    return await fail('carrier_unreachable');
  }
  if (fees.length === 0) return await fail('fees_empty');
  await ctx.runMutation(internal.carrierFees.save, { merchantId, carrier: carrierId, fees });
  return { ok: true, count: fees.length };
}

/** "Refresh prices" button. */
export const refresh = action({
  args: { carrier: carrierV },
  handler: async (ctx, args): Promise<FeeResult> => {
    const merchantId = await ctx.runQuery(internal.carrierImport.callerMerchant, {});
    return refreshFees(ctx, merchantId, args.carrier);
  },
});

/** Runs right after credentials are saved, and daily for every connected account. */
export const refreshForMerchant = internalAction({
  args: { merchantId: v.id('merchants'), carrier: carrierV },
  handler: async (ctx, args): Promise<FeeResult> => refreshFees(ctx, args.merchantId, args.carrier),
});

export const feeAccounts = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('carrierAccounts').take(1000);
    return rows
      .filter((r) => r.status === 'active')
      .filter((r) => {
        const c = getCarrier(r.carrier);
        return c !== null && canFetchFees(c.info.platform);
      })
      .map((r) => ({ merchantId: r.merchantId, carrier: r.carrier }));
  },
});

export const refreshAll = internalAction({
  args: {},
  handler: async (ctx) => {
    const accounts = await ctx.runQuery(internal.carrierFees.feeAccounts, {});
    // Spread the calls out so one carrier's API is not hit by every merchant at once.
    for (const [i, a] of accounts.entries()) await ctx.scheduler.runAfter(i * 5_000, internal.carrierFees.refreshForMerchant, a);
    return null;
  },
});
