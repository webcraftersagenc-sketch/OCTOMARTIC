import { v } from 'convex/values';
import { decryptString, randomToken } from '../shared/crypto';
import { googleAuthUrl, isSpreadsheetId } from '../shared/google';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action, internalAction, internalMutation, internalQuery, mutation, query, type ActionCtx } from './_generated/server';
import { appError, requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { encryptedV } from './validators';

const STATE_TTL_MS = 10 * 60_000;
const MAX_ACCOUNTS = 5;

/**
 * What the page needs to show the Google buttons. The API key and app id are public
 * values (they end up in the browser for Google's file picker anyway).
 */
export const config = query({
  args: {},
  handler: async () => ({
    enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    apiKey: process.env.GOOGLE_API_KEY ?? null,
    appId: process.env.GOOGLE_APP_ID ?? null,
  }),
});

export const accounts = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const rows = await ctx.db
      .query('googleAccounts')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(MAX_ACCOUNTS);
    // Never send the token to the client, even encrypted.
    return rows.map((r) => ({ _id: r._id, email: r.email, status: r.status, connectedAt: r._creationTime }));
  },
});

export const createState = internalMutation({
  args: { nonce: v.string() },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'manager');
    const count = (
      await ctx.db
        .query('googleAccounts')
        .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
        .take(MAX_ACCOUNTS)
    ).length;
    if (count >= MAX_ACCOUNTS) throw appError('INVALID_INPUT', 'google_limit');
    await ctx.db.insert('googleOAuthStates', { nonce: args.nonce, merchantId, userId, expiresAt: Date.now() + STATE_TTL_MS });
    return null;
  },
});

/** Step 1: the merchant accepted the terms; send them to Google's consent screen. */
export const startConnect = action({
  args: {},
  handler: async (ctx): Promise<{ url: string }> => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) throw appError('INVALID_INPUT', 'google_not_configured');
    const nonce = randomToken();
    await ctx.runMutation(internal.google.createState, { nonce });
    return {
      url: googleAuthUrl({ clientId: requireEnv('GOOGLE_CLIENT_ID'), redirectUri: `${requireEnv('CONVEX_SITE_URL')}/google/callback`, state: nonce }),
    };
  },
});

export const consumeState = internalMutation({
  args: { nonce: v.string() },
  handler: async (ctx, args) => {
    const state = await ctx.db
      .query('googleOAuthStates')
      .withIndex('by_nonce', (q) => q.eq('nonce', args.nonce))
      .unique();
    if (!state) return null;
    await ctx.db.delete(state._id);
    if (state.expiresAt < Date.now()) return null;
    return { merchantId: state.merchantId, userId: state.userId };
  },
});

export const saveAccount = internalMutation({
  args: { merchantId: v.id('merchants'), userId: v.id('users'), email: v.string(), refreshToken: encryptedV },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('googleAccounts')
      .withIndex('by_merchant_email', (q) => q.eq('merchantId', args.merchantId).eq('email', args.email))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { refreshToken: args.refreshToken, status: 'active', connectedBy: args.userId });
      // Sheets that stopped because access was lost can run again.
      const sources = await ctx.db
        .query('sheetSources')
        .withIndex('by_google_account', (q) => q.eq('googleAccountId', existing._id))
        .take(50);
      for (const s of sources) if (s.lastError?.startsWith('google_')) await ctx.db.patch(s._id, { lastError: undefined });
      return existing._id;
    }
    return await ctx.db.insert('googleAccounts', { merchantId: args.merchantId, email: args.email, refreshToken: args.refreshToken, connectedBy: args.userId, status: 'active' });
  },
});

/** Removes the account; its sheets are paused (imported orders stay). */
export const disconnect = mutation({
  args: { accountId: v.id('googleAccounts') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const account = await ctx.db.get(args.accountId);
    if (!account || account.merchantId !== merchantId) throw appError('NOT_FOUND');
    const sources = await ctx.db
      .query('sheetSources')
      .withIndex('by_google_account', (q) => q.eq('googleAccountId', account._id))
      .take(50);
    for (const s of sources) await ctx.db.patch(s._id, { active: false, lastError: 'google_disconnected', googleAccountId: undefined });
    await ctx.scheduler.runAfter(0, internal.google.revoke, { refreshToken: account.refreshToken });
    await ctx.db.delete(account._id);
    return null;
  },
});

/** Tells Google to drop the grant, so the app keeps no access after disconnecting. */
export const revoke = internalAction({
  args: { refreshToken: encryptedV },
  handler: async (_ctx, args) => {
    const token = await decryptString(args.refreshToken, requireEnv('ENCRYPTION_KEY'));
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
    }).catch(() => undefined);
    return null;
  },
});

export const getAccount = internalQuery({
  args: { accountId: v.id('googleAccounts') },
  handler: async (ctx, args) => ctx.db.get(args.accountId),
});

export const callerAccount = internalQuery({
  args: { accountId: v.id('googleAccounts') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const account = await ctx.db.get(args.accountId);
    if (!account || account.merchantId !== merchantId) throw appError('NOT_FOUND');
    return account._id;
  },
});

export const markRevoked = internalMutation({
  args: { accountId: v.id('googleAccounts') },
  handler: async (ctx, args) => {
    const account = await ctx.db.get(args.accountId);
    if (account) await ctx.db.patch(account._id, { status: 'revoked' });
    return null;
  },
});

export class GoogleError extends Error {
  constructor(public code: 'google_revoked' | 'google_unreachable' | 'google_no_access' | 'sheet_not_found' | 'google_not_configured') {
    super(code);
  }
}

/** A short-lived access token from the stored refresh token. */
export async function accessTokenFor(ctx: ActionCtx, accountId: Id<'googleAccounts'>): Promise<string> {
  const account = await ctx.runQuery(internal.google.getAccount, { accountId });
  if (!account) throw new GoogleError('google_revoked');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new GoogleError('google_not_configured');
  const refreshToken = await decryptString(account.refreshToken, requireEnv('ENCRYPTION_KEY'));
  let res: Response;
  try {
    res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
    });
  } catch {
    throw new GoogleError('google_unreachable');
  }
  const body = (await res.json().catch(() => null)) as { access_token?: string; error?: string } | null;
  if (body?.error === 'invalid_grant') {
    // The merchant removed the app's access in their Google account.
    await ctx.runMutation(internal.google.markRevoked, { accountId });
    throw new GoogleError('google_revoked');
  }
  if (!res.ok || !body?.access_token) throw new GoogleError('google_unreachable');
  if (account.status !== 'active') await ctx.runMutation(internal.google.markActive, { accountId });
  return body.access_token;
}

export const markActive = internalMutation({
  args: { accountId: v.id('googleAccounts') },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.accountId, { status: 'active' });
    return null;
  },
});

/** Calls a Google API with an access token and maps HTTP failures to error codes. */
export async function googleGet(url: string, token: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  } catch {
    throw new GoogleError('google_unreachable');
  }
  if (res.status === 401 || res.status === 403) throw new GoogleError('google_no_access');
  if (res.status === 404) throw new GoogleError('sheet_not_found');
  if (!res.ok) throw new GoogleError('google_unreachable');
  return res.json();
}

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

/** Token for Google's file picker in the browser, scoped to drive.file. */
export const pickerToken = action({
  args: { accountId: v.id('googleAccounts') },
  handler: async (ctx, args): Promise<Result<{ accessToken: string }>> => {
    await ctx.runQuery(internal.google.callerAccount, args);
    try {
      return { ok: true, accessToken: await accessTokenFor(ctx, args.accountId) };
    } catch (e) {
      if (e instanceof GoogleError) return { ok: false, error: e.code };
      throw e;
    }
  },
});

/** Tabs of a picked spreadsheet, for the "choose sheet" list. */
export const listTabs = action({
  args: { accountId: v.id('googleAccounts'), spreadsheetId: v.string() },
  handler: async (ctx, args): Promise<Result<{ title: string; tabs: { sheetId: number; title: string }[] }>> => {
    await ctx.runQuery(internal.google.callerAccount, { accountId: args.accountId });
    if (!isSpreadsheetId(args.spreadsheetId)) return { ok: false, error: 'sheet_url_invalid' };
    try {
      const token = await accessTokenFor(ctx, args.accountId);
      const body = (await googleGet(
        `https://sheets.googleapis.com/v4/spreadsheets/${args.spreadsheetId}?fields=properties.title,sheets.properties(sheetId,title)`,
        token,
      )) as { properties?: { title?: string }; sheets?: { properties?: { sheetId?: number; title?: string } }[] };
      const tabs = (body.sheets ?? []).flatMap((s) =>
        typeof s.properties?.sheetId === 'number' && s.properties.title ? [{ sheetId: s.properties.sheetId, title: s.properties.title }] : [],
      );
      return { ok: true, title: body.properties?.title ?? '', tabs };
    } catch (e) {
      if (e instanceof GoogleError) return { ok: false, error: e.code };
      throw e;
    }
  },
});
