/**
 * Google account connection for Google Sheets.
 *
 * Scope choice: `drive.file` only. The merchant picks each spreadsheet in Google's own
 * file picker, and the app can read just those files, never the rest of their Drive.
 * It is a non-sensitive scope, so the app needs no restricted-scope security review.
 */
export const GOOGLE_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/drive.file'] as const;

export function googleAuthUrl(p: { clientId: string; redirectUri: string; state: string; loginHint?: string }): string {
  const q = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPES.join(' '),
    // A refresh token, so sheets keep syncing in the background.
    access_type: 'offline',
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
    state: p.state,
  });
  if (p.loginHint) q.set('login_hint', p.loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}`;
}

/**
 * Email from an id_token received directly from Google's token endpoint over TLS
 * (so its signature does not need re-checking here).
 */
export function idTokenEmail(idToken: string): string | null {
  const part = idToken.split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const json: unknown = JSON.parse(atob(b64));
    if (typeof json !== 'object' || json === null) return null;
    const email = (json as Record<string, unknown>).email;
    return typeof email === 'string' && email.includes('@') ? email.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** Sheets API `values` → rows of strings (cells may be numbers or missing). */
export function valuesToRows(values: unknown): string[][] {
  if (!Array.isArray(values)) return [];
  return values.map((row) => (Array.isArray(row) ? row.map((c) => (c === null || c === undefined ? '' : String(c))) : []));
}

/** A1 range for a whole tab; quotes are doubled inside the quoted name. */
export function tabRange(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

/** Spreadsheet ids from Drive/Picker are URL-safe base64-ish strings. */
export function isSpreadsheetId(id: string): boolean {
  return /^[A-Za-z0-9_-]{20,100}$/.test(id);
}
