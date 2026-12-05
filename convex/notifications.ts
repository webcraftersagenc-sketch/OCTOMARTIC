import { v } from 'convex/values';
import { createMockProvider, renderTemplate, type NotificationProvider } from '../shared/notifications/types';
import { internal } from './_generated/api';
import { internalAction, internalMutation } from './_generated/server';

const templateV = v.union(v.literal('order_confirmed'), v.literal('out_for_delivery'), v.literal('delivered'), v.literal('custom'));

function provider(): NotificationProvider {
  // Swap for a real SMS/WhatsApp provider here once one is chosen.
  return createMockProvider();
}

export const send = internalAction({
  args: {
    merchantId: v.id('merchants'),
    orderId: v.optional(v.id('orders')),
    to: v.string(),
    template: templateV,
    params: v.record(v.string(), v.string()),
  },
  handler: async (ctx, args) => {
    const p = provider();
    const message = { channel: 'sms' as const, to: args.to, template: args.template, params: args.params };
    const result = await p.send(message);
    await ctx.runMutation(internal.notifications.record, {
      merchantId: args.merchantId,
      orderId: args.orderId,
      provider: p.name,
      to: args.to,
      template: args.template,
      text: renderTemplate(message),
      status: result.ok ? 'sent' : 'failed',
      error: result.ok ? undefined : result.error,
    });
    return null;
  },
});

export const record = internalMutation({
  args: {
    merchantId: v.id('merchants'),
    orderId: v.optional(v.id('orders')),
    provider: v.string(),
    to: v.string(),
    template: v.string(),
    text: v.string(),
    status: v.union(v.literal('sent'), v.literal('failed')),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert('notifications', { ...args, channel: 'sms', attempts: 1 });
    return null;
  },
});
