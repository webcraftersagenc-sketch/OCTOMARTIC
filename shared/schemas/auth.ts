import { z } from 'zod';
import { normalizeAlgerianPhone } from '../phone';

/** Store slug: used as a subdomain, so DNS-label rules apply. */
export const storeSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'store_too_short')
  .max(30, 'store_too_long')
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, 'store_invalid');

export const signInSchema = z.object({
  email: z.email('email_invalid').trim().toLowerCase(),
  store: storeSlugSchema,
  password: z.string().min(1, 'required'),
});
export type SignInInput = z.infer<typeof signInSchema>;

const signUpFields = z.object({
    firstName: z.string().trim().min(1, 'required').max(50),
    lastName: z.string().trim().min(1, 'required').max(50),
    email: z.email('email_invalid').trim().toLowerCase(),
    phone: z.string().transform((raw, ctx) => {
      const r = normalizeAlgerianPhone(raw);
      if (!r.ok) {
        ctx.addIssue({ code: 'custom', message: 'phone_invalid' });
        return z.NEVER;
      }
      return r.e164;
    }),
    store: storeSlugSchema,
    password: z.string().min(8, 'password_too_short').max(128),
    confirmPassword: z.string(),
  });
const passwordsMatch = (d: { password: string; confirmPassword: string }) => d.password === d.confirmPassword;
export const signUpSchema = signUpFields.refine(passwordsMatch, { path: ['confirmPassword'], message: 'password_mismatch' });
/** Joining a team from an invite link: no store of their own. */
export const inviteSignUpSchema = signUpFields
  .extend({ store: storeSlugSchema.optional() })
  .refine(passwordsMatch, { path: ['confirmPassword'], message: 'password_mismatch' });
export type SignUpInput = z.infer<typeof signUpSchema>;
