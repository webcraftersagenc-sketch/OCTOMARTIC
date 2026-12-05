import { v } from 'convex/values';
import { applyDelta, MAX_QUANTITY, normalizeSku, stockLevel, validateProduct, type ProductInput } from '../shared/stock';
import type { Doc, Id } from './_generated/dataModel';
import { mutation, query, type MutationCtx } from './_generated/server';
import { appError, getOwned, requireMember } from './lib/access';

const MAX_PRODUCTS = 2000;
const MAX_IMPORT_ROWS = 500;

const productFields = {
  name: v.string(),
  sku: v.optional(v.string()),
  category: v.optional(v.string()),
  buyPrice: v.number(),
  sellPrice: v.number(),
  lowStockAt: v.number(),
};

const reasonV = v.union(v.literal('restock'), v.literal('adjust'), v.literal('return'), v.literal('damaged'));

function checked(input: ProductInput): ProductInput {
  const res = validateProduct(input);
  if (!res.ok) throw appError('INVALID_INPUT', res.error);
  return res.value;
}

async function assertSkuFree(ctx: MutationCtx, merchantId: Id<'merchants'>, sku: string | undefined, except?: Id<'products'>) {
  if (!sku) return;
  const clash = await ctx.db
    .query('products')
    .withIndex('by_merchant_sku', (q) => q.eq('merchantId', merchantId).eq('sku', sku))
    .first();
  if (clash && clash._id !== except) throw appError('CONFLICT', 'sku_taken');
}

async function record(
  ctx: MutationCtx,
  product: Doc<'products'>,
  delta: number,
  reason: Doc<'stockMovements'>['reason'],
  extra: { actorId?: Id<'users'>; orderId?: Id<'orders'>; note?: string },
) {
  const next = applyDelta(product.quantity, delta);
  if (next === null) throw appError('INVALID_INPUT', 'stock_quantity_invalid');
  await ctx.db.patch(product._id, { quantity: next });
  await ctx.db.insert('stockMovements', { merchantId: product.merchantId, productId: product._id, delta, quantityAfter: next, reason, ...extra });
  return next;
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId, role } = await requireMember(ctx);
    const rows = await ctx.db
      .query('products')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(MAX_PRODUCTS);
    return Promise.all(
      rows.map(async (p) => ({
        _id: p._id,
        _creationTime: p._creationTime,
        name: p.name,
        sku: p.sku ?? null,
        category: p.category ?? null,
        // Purchase prices are for managers only.
        buyPrice: role === 'agent' ? 0 : p.buyPrice,
        sellPrice: p.sellPrice,
        quantity: p.quantity,
        lowStockAt: p.lowStockAt,
        level: stockLevel(p.quantity, p.lowStockAt),
        imageUrl: p.imageId ? await ctx.storage.getUrl(p.imageId) : null,
      })),
    );
  },
});

/** Latest movements, for one product or the whole store. */
export const history = query({
  args: { productId: v.optional(v.id('products')) },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    let rows: Doc<'stockMovements'>[];
    if (args.productId) {
      const product = await getOwned(ctx, merchantId, args.productId);
      rows = await ctx.db
        .query('stockMovements')
        .withIndex('by_product', (q) => q.eq('productId', product._id))
        .order('desc')
        .take(100);
    } else {
      rows = await ctx.db
        .query('stockMovements')
        .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
        .order('desc')
        .take(50);
    }
    const names = new Map<string, string>();
    return Promise.all(
      rows.map(async (m) => {
        let actor = '';
        if (m.actorId) {
          const cached = names.get(m.actorId);
          if (cached !== undefined) actor = cached;
          else {
            const u = await ctx.db.get(m.actorId);
            actor = [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || '';
            names.set(m.actorId, actor);
          }
        }
        const product = args.productId ? null : await ctx.db.get(m.productId);
        const order = m.orderId ? await ctx.db.get(m.orderId) : null;
        return {
          _id: m._id,
          _creationTime: m._creationTime,
          productName: product?.name ?? null,
          delta: m.delta,
          quantityAfter: m.quantityAfter,
          reason: m.reason,
          note: m.note ?? null,
          actor,
          orderName: order?.externalName ?? null,
        };
      }),
    );
  },
});

export const generateImageUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMember(ctx, 'manager');
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: { ...productFields, quantity: v.number(), imageId: v.optional(v.id('_storage')) },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'manager');
    const { quantity, imageId, ...fields } = args;
    const value = checked(fields);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) throw appError('INVALID_INPUT', 'stock_quantity_invalid');
    await assertSkuFree(ctx, merchantId, value.sku);
    const id = await ctx.db.insert('products', { merchantId, ...value, quantity: 0, imageId });
    const product = await ctx.db.get(id);
    if (product && quantity > 0) await record(ctx, product, quantity, 'initial', { actorId: userId });
    return id;
  },
});

export const update = mutation({
  args: { productId: v.id('products'), ...productFields, imageId: v.optional(v.union(v.id('_storage'), v.null())) },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const product = await getOwned(ctx, merchantId, args.productId);
    const { productId: _ignored, imageId, ...fields } = args;
    const value = checked(fields);
    await assertSkuFree(ctx, merchantId, value.sku, product._id);
    // undefined keeps the image, null removes it, an id replaces it.
    const nextImage = imageId === undefined ? product.imageId : (imageId ?? undefined);
    if (product.imageId && product.imageId !== nextImage) await ctx.storage.delete(product.imageId);
    await ctx.db.patch(product._id, { ...value, sku: value.sku, category: value.category, imageId: nextImage });
    return null;
  },
});

/** Deletes products with their history. Orders keep their own copy of line items. */
export const remove = mutation({
  args: { productIds: v.array(v.id('products')) },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    if (args.productIds.length > 100) throw appError('INVALID_INPUT');
    for (const id of args.productIds) {
      const product = await getOwned(ctx, merchantId, id);
      const moves = await ctx.db
        .query('stockMovements')
        .withIndex('by_product', (q) => q.eq('productId', product._id))
        .take(1000);
      for (const m of moves) await ctx.db.delete(m._id);
      if (product.imageId) await ctx.storage.delete(product.imageId);
      await ctx.db.delete(product._id);
    }
    return null;
  },
});

export const adjust = mutation({
  args: { productId: v.id('products'), delta: v.number(), reason: reasonV, note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'manager');
    const product = await getOwned(ctx, merchantId, args.productId);
    if (args.delta === 0) throw appError('INVALID_INPUT', 'stock_quantity_invalid');
    return await record(ctx, product, args.delta, args.reason, { actorId: userId, note: args.note?.trim().slice(0, 300) || undefined });
  },
});

/**
 * Bulk create/update from a CSV. Rows match an existing product by SKU, otherwise by
 * exact name (case-insensitive), so re-importing the same file never duplicates products.
 * The file's quantity becomes the new stock level and the difference is logged.
 */
export const importRows = mutation({
  args: { rows: v.array(v.object({ ...productFields, quantity: v.number() })) },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'manager');
    if (args.rows.length > MAX_IMPORT_ROWS) throw appError('INVALID_INPUT', 'import_too_large');
    const existing = await ctx.db
      .query('products')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(MAX_PRODUCTS);
    const bySku = new Map(existing.filter((p) => p.sku).map((p) => [p.sku, p]));
    const byName = new Map(existing.map((p) => [p.name.toLowerCase(), p]));
    let created = 0;
    let updated = 0;
    for (const row of args.rows) {
      const { quantity, ...fields } = row;
      const value = checked(fields);
      if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) throw appError('INVALID_INPUT', 'stock_quantity_invalid');
      const match = (value.sku && bySku.get(value.sku)) || byName.get(value.name.toLowerCase());
      if (match) {
        if (value.sku && value.sku !== match.sku) await assertSkuFree(ctx, merchantId, value.sku, match._id);
        await ctx.db.patch(match._id, { ...value, sku: value.sku ?? match.sku });
        const fresh = await ctx.db.get(match._id);
        if (fresh && quantity !== fresh.quantity) await record(ctx, fresh, quantity - fresh.quantity, 'import', { actorId: userId });
        updated++;
      } else {
        if (existing.length + created >= MAX_PRODUCTS) throw appError('INVALID_INPUT', 'import_too_large');
        const id = await ctx.db.insert('products', { merchantId, ...value, quantity: 0 });
        const product = await ctx.db.get(id);
        if (product && quantity > 0) await record(ctx, product, quantity, 'import', { actorId: userId });
        if (product) {
          if (product.sku) bySku.set(product.sku, product);
          byName.set(product.name.toLowerCase(), product);
        }
        created++;
      }
    }
    return { created, updated };
  },
});

/**
 * Called when an order is confirmed: takes each line out of stock when its SKU matches a
 * product. Runs once per order; stock stops at zero rather than going negative.
 */
export async function deductForOrder(ctx: MutationCtx, order: Doc<'orders'>, actorId: Id<'users'>): Promise<void> {
  const done = await ctx.db
    .query('stockMovements')
    .withIndex('by_order', (q) => q.eq('orderId', order._id))
    .first();
  if (done) return;
  for (const item of order.items) {
    const sku = normalizeSku(item.sku);
    if (!sku) continue;
    const product = await ctx.db
      .query('products')
      .withIndex('by_merchant_sku', (q) => q.eq('merchantId', order.merchantId).eq('sku', sku))
      .first();
    if (!product) continue;
    const take = Math.min(product.quantity, item.quantity);
    if (take > 0) await record(ctx, product, -take, 'order', { actorId, orderId: order._id });
  }
}
