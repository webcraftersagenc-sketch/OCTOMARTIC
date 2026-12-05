import { v } from 'convex/values';
import { decryptString } from '../shared/crypto';
import { getCarrier } from '../shared/carriers/registry';
import { CarrierError } from '../shared/carriers/types';
import { canUpload, checkDraft, CommuneNotFoundError, createParcel, type ParcelDraft } from '../shared/carriers/upload';
import { internal } from './_generated/api';
import { action, internalMutation, internalQuery } from './_generated/server';
import { appError, getOwned, requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { insertShipment } from './tracking';
import { carrierV } from './validators';

/** Loads what the upload needs, checking the caller may act on this order. */
export const uploadContext = internalQuery({
  args: { orderId: v.id('orders'), carrier: carrierV },
  handler: async (ctx, args) => {
    const { merchantId, merchant } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    if (order.confirmationStatus !== 'confirmed') throw appError('CONFLICT', 'order_not_confirmed');
    const existing = await ctx.db
      .query('shipments')
      .withIndex('by_order', (q) => q.eq('orderId', order._id))
      .first();
    if (existing) throw appError('CONFLICT', 'shipment_exists');
    const account = await ctx.db
      .query('carrierAccounts')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId).eq('carrier', args.carrier))
      .unique();
    if (!account || account.status !== 'active') throw appError('CONFLICT', 'no_active_credentials');
    const draft: Partial<ParcelDraft> = {
      reference: order.externalName.replace(/^#/, ''),
      customerName: order.customer.name,
      phone: order.customer.phone ?? order.customer.phoneRaw,
      address: order.addressLine,
      wilayaCode: order.wilayaCode,
      communeName: order.communeName,
      codAmount: order.total,
      products: order.items
        .map((i) => `${i.quantity}x ${i.title}${i.variant ? ` (${i.variant})` : ''}`)
        .join(', ')
        .slice(0, 250),
      note: order.note,
      stopDesk: order.deliveryType === 'stopdesk',
      originWilayaCode: merchant.settings.originWilayaCode,
    };
    return { draft, credentials: account.credentials, accountId: account._id };
  },
});

export const recordUpload = internalMutation({
  args: { orderId: v.id('orders'), carrier: carrierV, trackingId: v.string(), communeName: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    // Keep the carrier's spelling picked by the merchant, so the next parcel matches directly.
    if (args.communeName) await ctx.db.patch(order._id, { communeName: args.communeName.trim().slice(0, 100) });
    return await insertShipment(ctx, {
      merchantId,
      userId,
      order,
      carrier: args.carrier,
      trackingId: args.trackingId,
      source: 'carrier_api',
    });
  },
});

type SendResult = { ok: true; trackingId: string } | { ok: false; error: string; message?: string; communes?: string[] };

/**
 * Creates the parcel at the delivery company and stores the tracking number it returns.
 * Carrier refusals come back as { ok: false, message } with the carrier's own words.
 */
export const send = action({
  args: { orderId: v.id('orders'), carrier: carrierV, commune: v.optional(v.string()) },
  handler: async (ctx, args): Promise<SendResult> => {
    const carrier = getCarrier(args.carrier);
    if (!carrier) return { ok: false, error: 'carrier_unknown' };
    if (!canUpload(carrier.info.platform)) return { ok: false, error: 'upload_unsupported' };
    const data = await ctx.runQuery(internal.carrierUpload.uploadContext, { orderId: args.orderId, carrier: args.carrier });
    if (args.commune) data.draft.communeName = args.commune.trim().slice(0, 100);
    const problem = checkDraft(data.draft, carrier.info.platform);
    if (problem) return { ok: false, error: problem };
    const draft = data.draft as ParcelDraft;
    if (draft.stopDesk && carrier.info.platform === 'yalidine') return { ok: false, error: 'stopdesk_unsupported' };
    let trackingId: string;
    try {
      const creds = carrier.adapter.parseCredentials(JSON.parse(await decryptString(data.credentials, requireEnv('ENCRYPTION_KEY'))));
      trackingId = await createParcel(carrier.info.platform, draft, creds, {
        baseUrl: carrier.info.baseUrl,
        fetchFn: fetch,
      });
    } catch (e) {
      if (e instanceof CommuneNotFoundError) return { ok: false, error: 'commune_not_found', communes: e.options.slice(0, 200) };
      if (e instanceof CarrierError) {
        if (e.kind === 'auth') {
          await ctx.runMutation(internal.carrierAccounts.markInvalid, {
            accountId: data.accountId,
          });
          return { ok: false, error: 'carrier_auth' };
        }
        return { ok: false, error: 'carrier_refused', message: e.message };
      }
      return {
        ok: false,
        error: 'carrier_refused',
        message: String(e).slice(0, 200),
      };
    }
    await ctx.runMutation(internal.carrierUpload.recordUpload, {
      orderId: args.orderId,
      carrier: args.carrier,
      trackingId,
      communeName: args.commune,
    });
    return { ok: true, trackingId };
  },
});
