import { v } from 'convex/values';
import { decryptString } from '../shared/crypto';
import { canImport, ecotrackListParcels, type ImportedParcel } from '../shared/carriers/importParcels';
import type { EcotrackCredentials } from '../shared/carriers/platforms/ecotrack';
import { getCarrier } from '../shared/carriers/registry';
import { CarrierError } from '../shared/carriers/types';
import { normalizeAlgerianPhone } from '../shared/phone';
import { trackingInterval } from '../shared/scheduling';
import type { ShippingStatus } from '../shared/statuses';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action, internalAction, internalMutation, internalQuery, type ActionCtx } from './_generated/server';
import { requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { carrierV } from './validators';

const BATCH = 50;

const parcelV = v.object({
  tracking: v.string(),
  reference: v.optional(v.string()),
  customerName: v.string(),
  phone: v.string(),
  address: v.string(),
  wilayaCode: v.optional(v.number()),
  stopDesk: v.boolean(),
  amount: v.number(),
  carrierFee: v.number(),
  products: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
  rawStatus: v.string(),
  status: v.union(
    v.literal('not_shipped'),
    v.literal('shipped'),
    v.literal('in_transit'),
    v.literal('out_for_delivery'),
    v.literal('delivered'),
    v.literal('returned'),
    v.literal('failed'),
  ),
});

export const callerMerchant = internalQuery({
  args: {},
  handler: async (ctx) => (await requireMember(ctx, 'manager')).merchantId,
});

export const accountFor = internalQuery({
  args: { merchantId: v.id('merchants'), carrier: carrierV },
  handler: async (ctx, args) =>
    ctx.db
      .query('carrierAccounts')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', args.merchantId).eq('carrier', args.carrier))
      .unique(),
});

/**
 * Upserts imported parcels. A parcel already known by tracking number only gets its
 * status refreshed; a new one becomes a confirmed order with its shipment.
 */
export const applyImport = internalMutation({
  args: { merchantId: v.id('merchants'), carrier: carrierV, parcels: v.array(parcelV) },
  handler: async (ctx, args) => {
    let created = 0;
    let updated = 0;
    const now = Date.now();
    for (const p of args.parcels) {
      const shipment = await ctx.db
        .query('shipments')
        .withIndex('by_carrier_tracking', (q) => q.eq('carrier', args.carrier).eq('trackingId', p.tracking))
        .first();
      if (shipment) {
        if (shipment.merchantId !== args.merchantId) continue;
        if (p.carrierFee > 0 && shipment.carrierFee !== p.carrierFee) await ctx.db.patch(shipment._id, { carrierFee: p.carrierFee });
        if (shipment.rawStatus !== p.rawStatus || shipment.status !== p.status) {
          await ctx.db.patch(shipment._id, { rawStatus: p.rawStatus, status: p.status, lastStatusChangeAt: p.updatedAt || now, lastCheckedAt: now });
          await ctx.db.patch(shipment.orderId, { shippingStatus: p.status });
          updated++;
        }
        continue;
      }
      const phone = normalizeAlgerianPhone(p.phone);
      const orderId = await ctx.db.insert('orders', {
        merchantId: args.merchantId,
        source: 'carrier',
        externalId: `${args.carrier}:${p.tracking}`,
        externalName: p.reference ?? p.tracking,
        sourceUpdatedAt: p.updatedAt,
        customer: { name: p.customerName, phone: phone.ok ? phone.e164 : undefined, phoneRaw: p.phone, phoneValid: phone.ok },
        wilayaCode: p.wilayaCode,
        addressLine: p.address,
        deliveryType: p.stopDesk ? 'stopdesk' : 'home',
        items: [{ externalLineId: '1', title: p.products || p.tracking, quantity: 1, unitPrice: p.amount }],
        shippingFee: 0,
        total: p.amount,
        confirmationStatus: 'confirmed',
        shippingStatus: p.status,
        callAttempts: 0,
      });
      const interval = trackingInterval(p.status);
      await ctx.db.insert('shipments', {
        merchantId: args.merchantId,
        orderId,
        carrier: args.carrier,
        trackingId: p.tracking,
        trackingSource: 'carrier_api',
        rawStatus: p.rawStatus,
        status: p.status,
        lastStatusChangeAt: p.updatedAt || now,
        lastCheckedAt: now,
        nextCheckAt: interval === null ? undefined : now + interval,
        consecutiveFailures: 0,
        carrierFee: p.carrierFee > 0 ? p.carrierFee : undefined,
      });
      await ctx.db.insert('orderEvents', {
        merchantId: args.merchantId,
        orderId,
        type: 'imported_from_carrier',
        data: JSON.stringify({ carrier: args.carrier, tracking: p.tracking, createdAt: p.createdAt }),
      });
      created++;
    }
    return { created, updated };
  },
});

type ImportResult = { ok: true; found: number; created: number; updated: number } | { ok: false; error: string };

async function importParcels(ctx: ActionCtx, merchantId: Id<'merchants'>, carrierId: string): Promise<ImportResult> {
  const carrier = getCarrier(carrierId);
  if (!carrier || !canImport(carrier.info.platform)) return { ok: false, error: 'import_unsupported' };
  const account = await ctx.runQuery(internal.carrierImport.accountFor, { merchantId, carrier: carrierId });
  if (!account) return { ok: false, error: 'no_active_credentials' };
  let parcels: ImportedParcel[];
  try {
    const creds = carrier.adapter.parseCredentials(JSON.parse(await decryptString(account.credentials, requireEnv('ENCRYPTION_KEY'))));
    parcels = await ecotrackListParcels(creds as EcotrackCredentials, { baseUrl: carrier.info.baseUrl, fetchFn: fetch });
  } catch (e) {
    if (e instanceof CarrierError && e.kind === 'auth') {
      await ctx.runMutation(internal.carrierAccounts.markInvalid, { accountId: account._id });
      return { ok: false, error: 'carrier_auth' };
    }
    return { ok: false, error: 'carrier_unreachable' };
  }
  // A working import proves the credentials, so a previously rejected account is active again.
  if (account.status !== 'active') await ctx.runMutation(internal.carrierImport.markActive, { accountId: account._id });
  let created = 0;
  let updated = 0;
  for (let i = 0; i < parcels.length; i += BATCH) {
    const batch = parcels.slice(i, i + BATCH).map((p) => ({ ...p, status: (carrier.adapter.normalizeStatus(p.rawStatus) ?? 'shipped') as ShippingStatus }));
    const res = await ctx.runMutation(internal.carrierImport.applyImport, { merchantId, carrier: carrierId, parcels: batch });
    created += res.created;
    updated += res.updated;
  }
  return { ok: true, found: parcels.length, created, updated };
}

export const markActive = internalMutation({
  args: { accountId: v.id('carrierAccounts') },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.accountId, { status: 'active' });
    return null;
  },
});

/** "Import my parcels" button. */
export const run = action({
  args: { carrier: carrierV },
  handler: async (ctx, args): Promise<ImportResult> => {
    const merchantId = await ctx.runQuery(internal.carrierImport.callerMerchant, {});
    return importParcels(ctx, merchantId, args.carrier);
  },
});

/** Runs right after credentials are saved, and periodically for every connected account. */
export const importForMerchant = internalAction({
  args: { merchantId: v.id('merchants'), carrier: carrierV },
  handler: async (ctx, args): Promise<ImportResult> => importParcels(ctx, args.merchantId, args.carrier),
});

export const importableAccounts = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('carrierAccounts').take(1000);
    return rows
      .filter((r) => r.status === 'active')
      .filter((r) => {
        const c = getCarrier(r.carrier);
        return c !== null && canImport(c.info.platform);
      })
      .map((r) => ({ merchantId: r.merchantId, carrier: r.carrier }));
  },
});

export const importAll = internalAction({
  args: {},
  handler: async (ctx) => {
    const accounts = await ctx.runQuery(internal.carrierImport.importableAccounts, {});
    for (const a of accounts) await ctx.scheduler.runAfter(0, internal.carrierImport.importForMerchant, a);
    return null;
  },
});
