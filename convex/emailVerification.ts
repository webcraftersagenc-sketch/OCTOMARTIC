import { v } from 'convex/values';
import { sha256Hex } from '../shared/crypto';
import { internal } from './_generated/api';
import { action, internalMutation, mutation } from './_generated/server';
import { appError, requireUser } from './lib/access';
import { loginEmail } from './lib/adminEmail';
import { emailLayout, sendEmail } from './lib/email';
import { localeV } from './validators';

const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const SUBJECT = { ar: 'رمز تأكيد البريد الإلكتروني', fr: 'Code de vérification', en: 'Your verification code' } as const;
const INTRO = {
  ar: 'أدخل هذا الرمز لتأكيد بريدك الإلكتروني. الرمز صالح لمدة 15 دقيقة.',
  fr: 'Saisissez ce code pour confirmer votre adresse e-mail. Il est valable 15 minutes.',
  en: 'Enter this code to confirm your email address. It is valid for 15 minutes.',
} as const;
const IGNORE = {
  ar: 'إذا لم تُنشئ حساباً، تجاهل هذه الرسالة.',
  fr: "Si vous n'avez pas créé de compte, ignorez ce message.",
  en: "If you didn't create an account, ignore this email.",
} as const;

/** Emails a fresh 6-digit code to the signed-in user (at most once a minute). */
export const sendCode = action({
  args: { locale: v.optional(localeV) },
  handler: async (ctx, args): Promise<{ sent: boolean; retryInSeconds: number }> => {
    // 6 digits from secure randomness, without modulo bias worth caring about at this size.
    const n = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
    const code = String(n % 1_000_000).padStart(6, '0');
    const stored: { email: string | null; retryInSeconds: number } = await ctx.runMutation(internal.emailVerification.storeCode, {
      codeHash: await sha256Hex(code),
    });
    if (!stored.email) return { sent: false, retryInSeconds: stored.retryInSeconds };
    const lang = args.locale ?? 'ar';
    const body = `<p style="line-height:1.6">${INTRO[lang]}</p>
<p style="text-align:center;margin:28px 0;font-size:34px;font-weight:bold;letter-spacing:10px;color:#5a0be4" dir="ltr">${code}</p>
<p style="font-size:12px;color:#777">${IGNORE[lang]}</p>`;
    const sent = await sendEmail(stored.email, SUBJECT[lang], emailLayout(lang, SUBJECT[lang], body));
    return { sent, retryInSeconds: Math.ceil(RESEND_COOLDOWN_MS / 1000) };
  },
});

/**
 * Replaces the signed-in user's code (the caller's identity passes through from the action).
 * Returns the address to send to, or null while cooling down / already verified.
 */
export const storeCode = internalMutation({
  args: { codeHash: v.string() },
  handler: async (ctx, args): Promise<{ email: string | null; retryInSeconds: number }> => {
    const user = await requireUser(ctx);
    if (user.emailVerifiedAt) return { email: null, retryInSeconds: 0 };
    const now = Date.now();
    const previous = await ctx.db
      .query('emailCodes')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .take(20);
    const latestSentAt = Math.max(0, ...previous.map((p) => p.expiresAt - CODE_TTL_MS));
    if (now - latestSentAt < RESEND_COOLDOWN_MS) {
      return { email: null, retryInSeconds: Math.ceil((RESEND_COOLDOWN_MS - (now - latestSentAt)) / 1000) };
    }
    for (const p of previous) await ctx.db.delete(p._id);
    await ctx.db.insert('emailCodes', { userId: user._id, codeHash: args.codeHash, expiresAt: now + CODE_TTL_MS, attempts: 0 });
    return { email: await loginEmail(ctx, user._id), retryInSeconds: 0 };
  },
});

/** Checks the code the user typed. Five wrong tries use the code up. */
export const verifyCode = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (user.emailVerifiedAt) return null;
    const entry = await ctx.db
      .query('emailCodes')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .first();
    if (!entry || entry.expiresAt < Date.now() || entry.attempts >= MAX_ATTEMPTS) throw appError('INVALID_INPUT', 'code_expired');
    const typed = args.code.replace(/\D/g, '');
    if ((await sha256Hex(typed)) !== entry.codeHash) {
      await ctx.db.patch(entry._id, { attempts: entry.attempts + 1 });
      // Throwing would roll back the attempt count, so report the error as a value.
      return { error: entry.attempts + 1 >= MAX_ATTEMPTS ? 'code_expired' : 'code_wrong' };
    }
    await ctx.db.delete(entry._id);
    await ctx.db.patch(user._id, { emailVerifiedAt: Date.now() });
    return null;
  },
});

/**
 * One-off, when turning verification on: accounts created before it count as verified.
 *   npx convex run emailVerification:markExistingVerified
 */
export const markExistingVerified = internalMutation({
  args: {},
  handler: async (ctx) => {
    let n = 0;
    const now = Date.now();
    for (const u of await ctx.db.query('users').take(5000)) {
      if (u.emailVerifiedAt) continue;
      await ctx.db.patch(u._id, { emailVerifiedAt: now });
      n++;
    }
    return { marked: n };
  },
});
