import { v } from 'convex/values';
import { WILAYAS } from '../shared/wilayas';
import { internalMutation, query } from './_generated/server';

/** Idempotent: inserts missing wilayas. Run with `npx convex run wilayas:seed`. */
export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    let inserted = 0;
    for (const w of WILAYAS) {
      const existing = await ctx.db
        .query('wilayas')
        .withIndex('by_code', (q) => q.eq('code', w.code))
        .unique();
      if (!existing) {
        await ctx.db.insert('wilayas', w);
        inserted++;
      }
    }
    return { inserted };
  },
});

/** Bulk import communes (e.g. from a carrier's commune list). */
export const importCommunes = internalMutation({
  args: {
    communes: v.array(
      v.object({ wilayaCode: v.number(), nameAr: v.string(), nameFr: v.string(), nameEn: v.string(), postalCode: v.optional(v.string()) }),
    ),
  },
  handler: async (ctx, args) => {
    for (const c of args.communes) await ctx.db.insert('communes', c);
    return { inserted: args.communes.length };
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => ctx.db.query('wilayas').withIndex('by_code').take(100),
});

export const communes = query({
  args: { wilayaCode: v.number() },
  handler: async (ctx, args) =>
    ctx.db
      .query('communes')
      .withIndex('by_wilaya', (q) => q.eq('wilayaCode', args.wilayaCode))
      .take(200),
});
