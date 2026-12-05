import { describe, expect, it } from 'vitest';
import { SHIPPING_STATUSES } from '../statuses';
import { detectCarrier } from './registry';
import { CarrierError, type FetchFn } from './types';
import { YALIDINE_STATUS_TABLE, yalidineAdapter } from './yalidine';

const creds = { apiId: 'id', apiToken: 'tok' };
const fakeFetch =
  (status: number, body: unknown): FetchFn =>
  async () =>
    new Response(JSON.stringify(body), { status });

describe('yalidine normalizeStatus', () => {
  it.each([
    ['Livré', 'delivered'],
    ['livre', 'delivered'],
    ['LIVRÉ', 'delivered'],
    ['Sorti en livraison', 'out_for_delivery'],
    ['En attente du client', 'out_for_delivery'],
    ['Vers Wilaya', 'in_transit'],
    ['Expédié', 'shipped'],
    ['Pas encore expédié', 'not_shipped'],
    ['Retourné au vendeur', 'returned'],
    ['Echèc livraison', 'failed'],
    ['Echec livraison', 'failed'],
  ])('%s → %s', (raw, status) => expect(yalidineAdapter.normalizeStatus(raw)).toBe(status));

  it('returns null for unknown statuses', () => {
    expect(yalidineAdapter.normalizeStatus('Statut inconnu')).toBeNull();
  });

  it('maps only to valid shipping statuses', () => {
    for (const k of Object.keys(YALIDINE_STATUS_TABLE)) expect(SHIPPING_STATUSES).toContain(k);
  });
});

describe('yalidine trackParcel', () => {
  it('parses the parcel status', async () => {
    const r = await yalidineAdapter.trackParcel(
      'yal-123',
      creds,
      fakeFetch(200, { data: [{ tracking: 'yal-123', last_status: 'Livré', date_last_status: '2026-12-04 15:30:00', to_wilaya_name: 'Alger' }] }),
    );
    expect(r).toEqual({ rawStatus: 'Livré', occurredAt: Date.parse('2026-12-04T15:30:00'), location: 'Alger' });
  });

  it('sends credentials as headers', async () => {
    let headers: HeadersInit | undefined;
    await yalidineAdapter.trackParcel('t', creds, async (_url, init) => {
      headers = init?.headers;
      return new Response(JSON.stringify({ data: [{ tracking: 't', last_status: 'Livré' }] }));
    });
    expect(headers).toMatchObject({ 'X-API-ID': 'id', 'X-API-TOKEN': 'tok' });
  });

  it.each([
    [401, 'auth'],
    [429, 'rate_limited'],
    [500, 'bad_response'],
  ] as const)('maps HTTP %i to %s', async (status, kind) => {
    await expect(yalidineAdapter.trackParcel('t', creds, fakeFetch(status, {}))).rejects.toMatchObject({ kind });
  });

  it('throws not_found for an empty result', async () => {
    await expect(yalidineAdapter.trackParcel('t', creds, fakeFetch(200, { data: [] }))).rejects.toBeInstanceOf(CarrierError);
  });

  it('wraps network failures', async () => {
    await expect(
      yalidineAdapter.trackParcel('t', creds, async () => {
        throw new TypeError('fetch failed');
      }),
    ).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('detectCarrier', () => {
  it('recognizes Yalidine in Shopify tracking_company', () => {
    expect(detectCarrier('Yalidine Express')).toBe('yalidine');
    expect(detectCarrier('DHL')).toBeNull();
    expect(detectCarrier(null)).toBeNull();
  });
});
