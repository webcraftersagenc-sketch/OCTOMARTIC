import { v } from 'convex/values';
import { failureBackoff } from '../../shared/scheduling';
import { detectCarrier } from '../../shared/carriers/registry';
import { verifyWebhookHmac } from '../../shared/shopify/hmac';
import { mapShopifyOrder, shopifyFulfillmentSchema, shopifyOrderSchema } from '../../shared/shopify/order';
import { internal } from '../_generated/api';
import type { Doc } from '../_generated/dataModel';
import { httpAction, internalMutation, type MutationCtx } from '../_generated/server';
import { requireEnv } from '../lib/env';
import { ingestOrderDraft } from '../orders/ingest';

const MAX_ATTEMPTS = 5;
const HANDLED_TOPICS = new Set(['orders/create', 'orders/updated', 'fulfillments/create', 'customers/data_request', 'customers/redact', 'shop/redact', 'app/uninstalled']);

/**
 * POST /shopify/webhooks. Verifies the HMAC over the raw body BEFORE parsing,
 * records the event (deduplicated by X-Shopify-Webhook-Id) and answers fast;
 * processing happens in a scheduled mutation.
 */
export const receive = httpAction(async (ctx, req) => {
  const raw = await req.text();
  const ok = await verifyWebhookHmac(raw, req.headers.get('X-Shopify-Hmac-Sha256'), requireEnv('SHOPIFY_API_SECRET'));
  if (!ok) return new Response('invalid hmac', { status: 401 });

  const topic = req.headers.get('X-Shopify-Topic') ?? '';
  const shop = req.headers.get('X-Shopify-Shop-Domain') ?? '';
  const webhookId = req.headers.get('X-Shopify-Webhook-Id') ?? req.headers.get('X-Shopify-Event-Id') ?? '';
  if (!webhookId || !HANDLED_TOPICS.has(topic)) return new Response('ignored', { status: 200 });

  const result = await ctx.runMutation(internal.shopify.webhooks.record, { shop, topic, webhookId, payload: raw });
  return new Response(result, { status: 200 });
});

export const record = internalMutation({
  args: { shop: v.string(), topic: v.string(), webhookId: v.string(), payload: v.string() },
  handler: async (ctx, args) => {
    const dup = await ctx.db.query('webhookEvents').withIndex('by_webhook_id', (q) => q.eq('webhookId', args.webhookId)).first();
    if (dup) return 'duplicate';
    const store = await ctx.db.query('shopifyStores').withIndex('by_shop_domain', (q) => q.eq('shopDomain', args.shop)).unique();
    if (!store) return 'unknown_shop';
    if (store.status !== 'active' && args.topic !== 'shop/redact') return 'store_disconnected';
    const eventId = await ctx.db.insert('webhookEvents', {
      storeId: store._id,
      merchantId: store.merchantId,
      webhookId: args.webhookId,
      topic: args.topic,
      payload: args.payload,
      status: 'received',
      attempts: 0,
    });
    await ctx.scheduler.runAfter(0, internal.shopify.webhooks.process, { eventId });
    return 'accepted';
  },
});

async function handle(ctx: MutationCtx, event: Doc<'webhookEvents'>): Promise<void> {
  const json: unknown = JSON.parse(event.payload);
  switch (event.topic) {
    case 'orders/create':
    case 'orders/updated': {
      const draft = mapShopifyOrder(shopifyOrderSchema.parse(json));
      await ingestOrderDraft(ctx, { merchantId: event.merchantId, source: 'shopify', storeId: event.storeId, draft });
      return;
    }
    case 'fulfillments/create': {
      const f = shopifyFulfillmentSchema.parse(json);
      const trackingId = f.tracking_number ?? f.tracking_numbers?.[0];
      const carrier = detectCarrier(f.tracking_company);
      if (!trackingId || !carrier) return;
      const order = await ctx.db
        .query('orders')
        .withIndex('by_merchant_external', (q) => q.eq('merchantId', event.merchantId).eq('source', 'shopify').eq('externalId', f.order_id))
        .unique();
      if (!order) throw new Error(`order ${f.order_id} not ingested yet`); // retried with backoff
      const existing = await ctx.db.query('shipments').withIndex('by_order', (q) => q.eq('orderId', order._id)).first();
      if (existing) return;
      const now = Date.now();
      const shipmentId = await ctx.db.insert('shipments', {
        merchantId: event.merchantId,
        orderId: order._id,
        carrier,
        trackingId,
        trackingSource: 'shopify_fulfillment',
        status: 'shipped',
        lastStatusChangeAt: now,
        nextCheckAt: now,
        consecutiveFailures: 0,
      });
      await ctx.db.patch(order._id, { shippingStatus: 'shipped' });
      await ctx.scheduler.runAfter(0, internal.tracking.pollOne, { shipmentId });
      return;
    }
    case 'app/uninstalled':
    case 'shop/redact':
      await ctx.db.patch(event.storeId, { status: 'disconnected' });
      return;
    default:
      // customers/data_request & customers/redact: we hold no data beyond orders the merchant owns.
      return;
  }
}

export const process = internalMutation({
  args: { eventId: v.id('webhookEvents') },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    if (!event || event.status === 'processed') return null;
    try {
      await handle(ctx, event);
      await ctx.db.patch(event._id, { status: 'processed', attempts: event.attempts + 1, error: undefined, nextAttemptAt: undefined });
    } catch (e) {
      const attempts = event.attempts + 1;
      await ctx.db.patch(event._id, {
        status: 'failed',
        attempts,
        error: e instanceof Error ? e.message.slice(0, 500) : 'unknown error',
        nextAttemptAt: attempts < MAX_ATTEMPTS ? Date.now() + failureBackoff(attempts) : undefined,
      });
    }
    return null;
  },
});

/** Cron: re-run failed webhook events whose backoff has elapsed. */
export const retryFailed = internalMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('webhookEvents')
      .withIndex('by_status', (q) => q.eq('status', 'failed').lte('nextAttemptAt', Date.now()))
      .take(100);
    let n = 0;
    for (const r of rows) {
      if (r.nextAttemptAt === undefined) continue;
      await ctx.scheduler.runAfter(0, internal.shopify.webhooks.process, { eventId: r._id });
      n++;
    }
    return { scheduled: n };
  },
});
