import { v } from 'convex/values';
import { detectMapping, missingRequired, parseCsv, parseSheetUrl, rowsToDrafts, sheetCsvUrl, type SheetMapping } from '../shared/sheets';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action, internalAction, internalMutation, internalQuery, mutation, query, type ActionCtx } from './_generated/server';
import { appError, requireMember } from './lib/access';
import { ingestOrderDraft, orderDraftV } from './orders/ingest';

const MAX_SOURCES = 10;
const MAX_ROWS = 5000;
const BATCH = 100;

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const rows = await ctx.db
      .query('sheetSources')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(MAX_SOURCES);
    return rows.map((r) => ({
      _id: r._id,
      url: r.url,
      active: r.active,
      headers: r.headers ?? [],
      mapping: r.mapping ?? {},
      lastSyncAt: r.lastSyncAt ?? null,
      lastError: r.lastError ?? null,
      lastCreated: r.lastCreated ?? 0,
      lastSkipped: r.lastSkipped ?? 0,
      totalRows: r.totalRows ?? 0,
    }));
  },
});

export const add = mutation({
  args: { url: v.string() },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const ref = parseSheetUrl(args.url);
    if (!ref) throw appError('INVALID_INPUT', 'sheet_url_invalid');
    const existing = await ctx.db
      .query('sheetSources')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(MAX_SOURCES);
    if (existing.some((s) => s.sheetId === ref.id && s.gid === ref.gid)) throw appError('CONFLICT', 'sheet_exists');
    if (existing.length >= MAX_SOURCES) throw appError('INVALID_INPUT', 'sheet_limit');
    const id = await ctx.db.insert('sheetSources', { merchantId, sheetId: ref.id, gid: ref.gid, url: args.url.trim().slice(0, 500), active: true });
    await ctx.scheduler.runAfter(0, internal.sheets.syncOne, { sourceId: id });
    return id;
  },
});

async function ownedSource(ctx: Parameters<typeof requireMember>[0], sourceId: Id<'sheetSources'>) {
  const { merchantId } = await requireMember(ctx, 'manager');
  const src = await ctx.db.get(sourceId);
  if (!src || src.merchantId !== merchantId) throw appError('NOT_FOUND');
  return src;
}

export const setActive = mutation({
  args: { sourceId: v.id('sheetSources'), active: v.boolean() },
  handler: async (ctx, args) => {
    const src = await ownedSource(ctx, args.sourceId);
    await ctx.db.patch(src._id, { active: args.active });
    return null;
  },
});

/** Stops syncing. Orders already imported stay. */
export const remove = mutation({
  args: { sourceId: v.id('sheetSources') },
  handler: async (ctx, args) => {
    const src = await ownedSource(ctx, args.sourceId);
    await ctx.db.delete(src._id);
    return null;
  },
});

export const getSource = internalQuery({
  args: { sourceId: v.id('sheetSources') },
  handler: async (ctx, args) => ctx.db.get(args.sourceId),
});

export const checkAccess = internalQuery({
  args: { sourceId: v.id('sheetSources') },
  handler: async (ctx, args) => (await ownedSource(ctx, args.sourceId))._id,
});

export const ingestBatch = internalMutation({
  args: { merchantId: v.id('merchants'), drafts: v.array(orderDraftV) },
  handler: async (ctx, args) => {
    let created = 0;
    for (const draft of args.drafts) {
      const res = await ingestOrderDraft(ctx, { merchantId: args.merchantId, source: 'google_sheets', draft });
      if (res.status === 'created') created++;
    }
    return created;
  },
});

export const saveResult = internalMutation({
  args: {
    sourceId: v.id('sheetSources'),
    error: v.optional(v.string()),
    headers: v.optional(v.array(v.string())),
    mapping: v.optional(v.record(v.string(), v.number())),
    created: v.optional(v.number()),
    skipped: v.optional(v.number()),
    totalRows: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const src = await ctx.db.get(args.sourceId);
    if (!src) return null;
    await ctx.db.patch(src._id, {
      lastSyncAt: Date.now(),
      lastError: args.error,
      ...(args.headers ? { headers: args.headers.slice(0, 40).map((h) => h.slice(0, 60)) } : {}),
      ...(args.mapping ? { mapping: args.mapping } : {}),
      ...(args.created !== undefined ? { lastCreated: args.created } : {}),
      ...(args.skipped !== undefined ? { lastSkipped: args.skipped } : {}),
      ...(args.totalRows !== undefined ? { totalRows: args.totalRows } : {}),
    });
    return null;
  },
});

type SyncResult = { ok: true; created: number; skipped: number; total: number } | { ok: false; error: string; missing?: string[] };

async function sync(ctx: ActionCtx, sourceId: Id<'sheetSources'>): Promise<SyncResult> {
  const src = await ctx.runQuery(internal.sheets.getSource, { sourceId });
  if (!src) return { ok: false, error: 'NOT_FOUND' };
  const fail = async (error: string, extra?: { headers?: string[]; mapping?: SheetMapping; missing?: string[] }): Promise<SyncResult> => {
    await ctx.runMutation(internal.sheets.saveResult, { sourceId, error, headers: extra?.headers, mapping: extra?.mapping as Record<string, number> | undefined });
    return { ok: false, error, missing: extra?.missing };
  };
  let text: string;
  try {
    const res = await fetch(sheetCsvUrl({ id: src.sheetId, gid: src.gid }), { redirect: 'follow' });
    const type = res.headers.get('content-type') ?? '';
    // A private sheet answers with Google's sign-in HTML page instead of CSV.
    if (res.status === 401 || res.status === 403 || type.includes('text/html')) return await fail('sheet_private');
    if (res.status === 404) return await fail('sheet_not_found');
    if (!res.ok) return await fail('sheet_unreachable');
    text = await res.text();
  } catch {
    return await fail('sheet_unreachable');
  }
  const rows = parseCsv(text).slice(0, MAX_ROWS + 1);
  const header = rows[0] ?? [];
  const mapping = detectMapping(header);
  const missing = missingRequired(mapping);
  if (missing.length > 0) return await fail('sheet_columns_missing', { headers: header, mapping, missing });
  const { drafts, skipped } = rowsToDrafts(rows.slice(1), mapping, `${src.sheetId}:${src.gid}`);
  let created = 0;
  for (let i = 0; i < drafts.length; i += BATCH) {
    created += await ctx.runMutation(internal.sheets.ingestBatch, { merchantId: src.merchantId, drafts: drafts.slice(i, i + BATCH) });
  }
  await ctx.runMutation(internal.sheets.saveResult, {
    sourceId,
    headers: header,
    mapping: mapping as Record<string, number>,
    created,
    skipped: skipped.length,
    totalRows: rows.length - 1,
  });
  return { ok: true, created, skipped: skipped.length, total: rows.length - 1 };
}

/** "Sync now" button. */
export const syncNow = action({
  args: { sourceId: v.id('sheetSources') },
  handler: async (ctx, args): Promise<SyncResult> => {
    await ctx.runQuery(internal.sheets.checkAccess, args);
    return sync(ctx, args.sourceId);
  },
});

export const syncOne = internalAction({
  args: { sourceId: v.id('sheetSources') },
  handler: async (ctx, args): Promise<SyncResult> => sync(ctx, args.sourceId),
});

export const activeSources = internalQuery({
  args: {},
  handler: async (ctx) =>
    (
      await ctx.db
        .query('sheetSources')
        .withIndex('by_active', (q) => q.eq('active', true))
        .take(2000)
    ).map((s) => s._id),
});

export const syncAll = internalAction({
  args: {},
  handler: async (ctx) => {
    const ids = await ctx.runQuery(internal.sheets.activeSources, {});
    for (const sourceId of ids) await ctx.scheduler.runAfter(0, internal.sheets.syncOne, { sourceId });
    return null;
  },
});
