import { encryptString } from '../shared/crypto';
import { idTokenEmail } from '../shared/google';
import { internal } from './_generated/api';
import { httpAction } from './_generated/server';
import { requireEnv } from './lib/env';

const BACK = '/app/sales-channels?tab=sheets&google=';

function redirect(result: string): Response {
  return new Response(null, { status: 302, headers: { Location: `${requireEnv('SITE_URL')}${BACK}${result}` } });
}

/** Step 2 of OAuth: Google redirects here with ?code&state (or ?error when the merchant cancels). */
export const callback = httpAction(async (ctx, req) => {
  const params = new URL(req.url).searchParams;
  const code = params.get('code');
  const state = params.get('state');
  if (params.get('error')) return redirect('cancelled');
  if (!code || !state) return redirect('invalid');

  const owner = await ctx.runMutation(internal.google.consumeState, { nonce: state });
  if (!owner) return redirect('expired');

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      code,
      client_id: requireEnv('GOOGLE_CLIENT_ID'),
      client_secret: requireEnv('GOOGLE_CLIENT_SECRET'),
      redirect_uri: `${requireEnv('CONVEX_SITE_URL')}/google/callback`,
      grant_type: 'authorization_code',
    }),
  }).catch(() => null);
  if (!tokenRes?.ok) return redirect('token_failed');
  const body = (await tokenRes.json().catch(() => null)) as { refresh_token?: string; id_token?: string; scope?: string } | null;
  const email = body?.id_token ? idTokenEmail(body.id_token) : null;
  // Without drive.file we could not read the picked sheets.
  if (!body?.scope?.includes('drive.file')) return redirect('scope_missing');
  if (!body.refresh_token || !email) return redirect('token_failed');

  await ctx.runMutation(internal.google.saveAccount, {
    merchantId: owner.merchantId,
    userId: owner.userId,
    email,
    refreshToken: await encryptString(body.refresh_token, requireEnv('ENCRYPTION_KEY')),
  });
  return redirect('connected');
});
