/**
 * Transactional email through Resend (https://resend.com).
 * Needs RESEND_API_KEY and EMAIL_FROM (e.g. "Tawsil <noreply@yourdomain.com>") on the deployment.
 */

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Sends one email. Call from actions only (uses fetch). Returns false when not sent. */
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.error('Email not sent: set RESEND_API_KEY and EMAIL_FROM on this deployment.');
    return false;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!res.ok) {
    console.error(`Email to ${to.replace(/^(.).*@/, '$1***@')} failed: ${res.status} ${await res.text()}`);
    return false;
  }
  return true;
}

/** Simple branded layout; `dir` follows the language. */
export function emailLayout(lang: 'ar' | 'fr' | 'en', title: string, body: string): string {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return `<div dir="${dir}" style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#180b3d">
<h2 style="color:#5a0be4">${title}</h2>${body}</div>`;
}
