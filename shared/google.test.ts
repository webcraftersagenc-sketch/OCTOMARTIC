import { describe, expect, it } from 'vitest';
import { googleAuthUrl, idTokenEmail, isSpreadsheetId, tabRange, valuesToRows } from './google';

describe('google sheets connection', () => {
  it('asks only for drive.file with offline access', () => {
    const url = new URL(googleAuthUrl({ clientId: 'cid', redirectUri: 'https://x.convex.site/google/callback', state: 'abc' }));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('scope')).toBe('openid email https://www.googleapis.com/auth/drive.file');
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('state')).toBe('abc');
    expect(url.searchParams.get('redirect_uri')).toBe('https://x.convex.site/google/callback');
  });

  it('reads the email from an id token payload', () => {
    const payload = btoa(JSON.stringify({ email: 'Shop@Gmail.com', sub: '1' })).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
    expect(idTokenEmail(`h.${payload}.s`)).toBe('shop@gmail.com');
    expect(idTokenEmail('garbage')).toBeNull();
    expect(idTokenEmail(`h.${btoa('{"sub":"1"}')}.s`)).toBeNull();
  });

  it('turns Sheets API values into string rows', () => {
    expect(valuesToRows([['Nom', 'Tel'], ['Ali', 551234567], ['Sara']])).toEqual([['Nom', 'Tel'], ['Ali', '551234567'], ['Sara']]);
    expect(valuesToRows(undefined)).toEqual([]);
  });

  it('quotes tab names and checks ids', () => {
    expect(tabRange("Commandes d'Ali")).toBe("'Commandes d''Ali'");
    expect(isSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms')).toBe(true);
    expect(isSpreadsheetId('../etc')).toBe(false);
  });
});
