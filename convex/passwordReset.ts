import { v } from 'convex/values';
import { randomToken, sha256Hex } from '../shared/crypto';
import { components, internal } from './_generated/api';
import { action, internalMutation, mutation } from './_generated/server';
import { appError } from './lib/access';
import { localeV } from './validators';

const TTL_MS = 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const SUBJECT = {
  ar: 'إعادة تعيين كلمة المرور',
  fr: 'Réinitialisation du mot de passe',
  en: 'Reset your password',
} as const;
const BODY = {
  ar: 'اضغط على الزر لاختيار كلمة مرور جديدة. الرابط صالح لمدة ساعة واحدة. إذا لم تطلب ذلك، تجاهل هذه الرسالة.',
  fr: "Cliquez sur le bouton pour choisir un nouveau mot de passe. Le lien est valable une heure. Si vous n'avez rien demandé, ignorez ce message.",
  en: "Click the button to choose a new password. The link is valid for one hour. If you didn't ask for this, ignore this email.",
} as const;
const BUTTON = { ar: 'كلمة مرور جديدة', fr: 'Nouveau mot de passe', en: 'New password' } as const;

/**
 * "Forgot password": emails a one-time link. The answer is the same whether or not the email
 * has an account, so the form cannot be used to find out who is registered.
 */
export const requestPasswordReset = action({
  args: { email: v.string(), locale: v.optional(localeV) },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw appError('INVALID_INPUT', 'email_invalid');
    const token = randomToken();
    const created: boolean = await ctx.runMutation(internal.passwordReset.storeToken, { email, tokenHash: await sha256Hex(token) });
    if (!created) return null;

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    const site = process.env.SITE_URL;
    if (!apiKey || !from || !site) {
      console.error('Password reset email not sent: set RESEND_API_KEY, EMAIL_FROM and SITE_URL on this deployment.');
      return null;
    }
    const lang = args.locale ?? 'ar';
    const link = `${site.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    const html = `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#180b3d">
<h2 style="color:#5a0be4">${SUBJECT[lang]}</h2><p style="line-height:1.6">${BODY[lang]}</p>
<p style="text-align:center;margin:28px 0"><a href="${link}" style="background:#6500ed;color:#fff;padding:12px 28px;border-radius:999px;text-decoration:none;font-weight:bold">${BUTTON[lang]}</a></p>
<p style="font-size:12px;color:#777;word-break:break-all" dir="ltr">${link}</p></div>`;
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject: SUBJECT[lang], html }),
    });
    if (!res.ok) console.error(`Password reset email failed: ${res.status} ${await res.text()}`);
    return null;
  },
});

/** Stores a reset token for the account, if it exists and none was sent in the last minute. */
export const storeToken = internalMutation({
  args: { email: v.string(), tokenHash: v.string() },
  handler: async (ctx, args): Promise<boolean> => {
    const userId = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username: args.email });
    if (!userId) return false;
    const user = await ctx.db.normalizeId('users', userId);
    if (!user) return false;
    const previous = await ctx.db
      .query('passwordResets')
      .withIndex('by_user', (q) => q.eq('userId', user))
      .take(20);
    const now = Date.now();
    if (previous.some((p) => p.expiresAt - TTL_MS > now - RESEND_COOLDOWN_MS)) return false;
    // Only the newest link works.
    for (const p of previous) await ctx.db.delete(p._id);
    await ctx.db.insert('passwordResets', { userId: user, tokenHash: args.tokenHash, expiresAt: now + TTL_MS });
    return true;
  },
});

/** Sets the new password from a reset link. The link works once. */
export const resetPasswordWithToken = mutation({
  args: { token: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    if (args.password.length < 8 || args.password.length > 128) throw appError('INVALID_INPUT', 'password_too_short');
    const tokenHash = await sha256Hex(args.token);
    const reset = await ctx.db
      .query('passwordResets')
      .withIndex('by_token_hash', (q) => q.eq('tokenHash', tokenHash))
      .unique();
    if (!reset || reset.expiresAt < Date.now()) throw appError('NOT_FOUND', 'reset_link_invalid');
    const result = await ctx.runMutation(components.authPassword.public._internal_dangerous_setPassword, {
      userId: reset.userId,
      password: args.password,
      minimumLength: 8,
    });
    if (!result.success) throw appError('INVALID_INPUT', 'password_too_short');
    await ctx.db.delete(reset._id);
    return null;
  },
});
