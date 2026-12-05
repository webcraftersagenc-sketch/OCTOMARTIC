import { describe, expect, it } from 'vitest';
import { SHIPPING_STATUSES } from '../statuses';
import { CARRIER_CATALOG, carrierInfo } from './catalog';
import { guessStatus } from './guess';
import { ecotrackAdapter } from './platforms/ecotrack';
import { maystroAdapter } from './platforms/maystro';
import { noestAdapter } from './platforms/noest';
import { procolisAdapter } from './platforms/procolis';
import { YALIDINE_STATUS_TABLE, yalidineAdapter } from './platforms/yalidine';
import { zrAdapter } from './platforms/zr';
import { detectCarrier, getCarrier, PLATFORM_ADAPTERS } from './registry';
import { CarrierError, PLATFORMS, type FetchFn } from './types';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const fixed =
  (status: number, body: unknown): FetchFn =>
  async () =>
    json(body, status);
/** Records the request and answers with `body`. */
function spy(body: unknown) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn: FetchFn = async (url, init) => {
    calls.push({ url, init });
    return json(body);
  };
  return { calls, fetchFn };
}
const ctx = (fetchFn: FetchFn, baseUrl = 'https://x.test') => ({ baseUrl, fetchFn });

describe('catalog', () => {
  it('has unique ids, https hosts and a known platform for every company', () => {
    const ids = new Set<string>();
    for (const c of CARRIER_CATALOG) {
      expect(ids.has(c.id), c.id).toBe(false);
      ids.add(c.id);
      expect(c.baseUrl).toMatch(/^https:\/\/[a-z0-9.-]+/);
      expect(PLATFORMS).toContain(c.platform);
    }
    expect(CARRIER_CATALOG.length).toBeGreaterThan(90);
  });

  it('builds EcoTrack hosts from the subdomain', () => {
    expect(carrierInfo('rocketdelivery')?.baseUrl).toBe('https://rocket.ecotrack.dz');
    expect(carrierInfo('golivri')?.baseUrl).toBe('https://golivri.ecotrack.dz');
    expect(carrierInfo('dhd')?.baseUrl).toBe('https://platform.dhd-dz.com');
  });

  it('every platform has an adapter', () => {
    for (const p of PLATFORMS) expect(PLATFORM_ADAPTERS[p].platform).toBe(p);
    expect(getCarrier('noest')?.adapter.platform).toBe('noest');
    expect(getCarrier('nope')).toBeNull();
  });
});

describe('detectCarrier', () => {
  it.each([
    ['Yalidine Express', 'yalidine'],
    ['yalidine', 'yalidine'],
    ['ZR Express', 'zr'],
    ['NOEST', 'noest'],
    ['Noest Express', 'noest'],
    ['Maystro', 'maystro'],
    ['DHD Livraison', 'dhd'],
    ['Guepex', 'guepex'],
  ])('%s → %s', (company, id) => expect(detectCarrier(company)).toBe(id));

  it('returns null for unknown or empty names', () => {
    expect(detectCarrier('DHL')).toBeNull();
    expect(detectCarrier(null)).toBeNull();
    expect(detectCarrier('  ')).toBeNull();
  });
});

describe('guessStatus', () => {
  it.each([
    ['En livraison', 'out_for_delivery'],
    ['Livré', 'delivered'],
    ['outForDelivery', 'out_for_delivery'],
    ['delivered', 'delivered'],
    ['returnedToSeller', 'returned'],
    ['inTransit', 'in_transit'],
    ['Annulé', 'failed'],
    ['Ramassé', 'shipped'],
    ['created', 'not_shipped'],
  ])('%s → %s', (raw, status) => expect(guessStatus(raw)).toBe(status));

  it('returns null when nothing matches', () => expect(guessStatus('Statut inconnu')).toBeNull());
});

describe('yalidine', () => {
  const creds = { apiId: 'id', apiToken: 'tok' };

  it.each([
    ['Livré', 'delivered'],
    ['LIVRÉ', 'delivered'],
    ['Sorti en livraison', 'out_for_delivery'],
    ['En attente du client', 'out_for_delivery'],
    ['Vers Wilaya', 'in_transit'],
    ['Expédié', 'shipped'],
    ['Pas encore expédié', 'not_shipped'],
    ['Retourné au vendeur', 'returned'],
    ['Echèc livraison', 'failed'],
  ])('%s → %s', (raw, status) => expect(yalidineAdapter.normalizeStatus(raw)).toBe(status));

  it('maps only to valid shipping statuses', () => {
    for (const k of Object.keys(YALIDINE_STATUS_TABLE)) expect(SHIPPING_STATUSES).toContain(k);
  });

  it('parses the parcel and sends credential headers to the company host', async () => {
    const s = spy({ data: [{ tracking: 'yal-123', last_status: 'Livré', date_last_status: '2026-12-04 15:30:00', to_wilaya_name: 'Alger' }] });
    const r = await yalidineAdapter.trackParcel('yal-123', creds, ctx(s.fetchFn, 'https://api.guepex.app'));
    expect(r).toEqual({ rawStatus: 'Livré', occurredAt: Date.parse('2026-12-04T15:30:00'), location: 'Alger' });
    expect(s.calls[0]?.url).toBe('https://api.guepex.app/v1/parcels/yal-123');
    expect(s.calls[0]?.init?.headers).toMatchObject({ 'X-API-ID': 'id', 'X-API-TOKEN': 'tok' });
  });

  it('never takes another parcel from a multi-row answer', async () => {
    const body = { data: [{ tracking: 'other', last_status: 'Livré' }, { tracking: 'mine', last_status: 'Centre' }] };
    await expect(yalidineAdapter.trackParcel('mine', creds, ctx(fixed(200, body)))).resolves.toMatchObject({ rawStatus: 'Centre' });
    await expect(yalidineAdapter.trackParcel('missing', creds, ctx(fixed(200, body)))).rejects.toMatchObject({ kind: 'not_found' });
  });

  it.each([
    [401, 'auth'],
    [404, 'not_found'],
    [429, 'rate_limited'],
    [500, 'bad_response'],
  ] as const)('maps HTTP %i to %s', async (status, kind) => {
    await expect(yalidineAdapter.trackParcel('t', creds, ctx(fixed(status, {})))).rejects.toMatchObject({ kind });
  });

  it('throws not_found for an empty result and wraps network failures', async () => {
    await expect(yalidineAdapter.trackParcel('t', creds, ctx(fixed(200, { data: [] })))).rejects.toBeInstanceOf(CarrierError);
    const broken: FetchFn = async () => {
      throw new TypeError('fetch failed');
    };
    await expect(yalidineAdapter.trackParcel('t', creds, ctx(broken))).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('ecotrack', () => {
  const creds = { apiToken: 'bearer-token-123' };

  it('queries trackings[] with a Bearer token and reads the last activity', async () => {
    const s = spy({
      'ECO-1': {
        activity: [
          { status: 'picked', date: '2026-12-01', time: '10:00:00', station: 'Alger' },
          { status: 'En livraison', date: '2026-12-02', time: '09:15:00', station: 'Oran' },
        ],
      },
    });
    const r = await ecotrackAdapter.trackParcel('ECO-1', creds, ctx(s.fetchFn, 'https://dhd.ecotrack.dz'));
    expect(r).toEqual({ rawStatus: 'En livraison', occurredAt: Date.parse('2026-12-02T09:15:00'), location: 'Oran' });
    expect(s.calls[0]?.url).toBe('https://dhd.ecotrack.dz/api/v1/get/trackings/info?trackings%5B%5D=ECO-1');
    expect(s.calls[0]?.init?.headers).toMatchObject({ Authorization: 'Bearer bearer-token-123' });
    expect(ecotrackAdapter.normalizeStatus(r.rawStatus)).toBe('out_for_delivery');
  });

  it('accepts the {data: {...}} shape and rejects other parcels', async () => {
    const body = { data: { 'ECO-2': { activity: [{ status: 'livred' }] } } };
    await expect(ecotrackAdapter.trackParcel('ECO-2', creds, ctx(fixed(200, body)))).resolves.toMatchObject({ rawStatus: 'livred' });
    await expect(ecotrackAdapter.trackParcel('ECO-9', creds, ctx(fixed(200, body)))).rejects.toMatchObject({ kind: 'not_found' });
  });

  it.each([
    ['livred', 'delivered'],
    ['encaissed', 'delivered'],
    ['return asked', 'returned'],
    ['vers wilaya', 'in_transit'],
    ['annule', 'failed'],
    ['prete a expedier', 'not_shipped'],
  ])('%s → %s', (raw, status) => expect(ecotrackAdapter.normalizeStatus(raw)).toBe(status));
});

describe('procolis', () => {
  const creds = { token: 'tok', key: 'k' };

  it('POSTs the tracking to /lire with token and key headers', async () => {
    const s = spy({ Colis: [{ Tracking: 'REF-1', Situation: 'Livrée', DateH_Action: '2026-12-03 18:00:00' }] });
    const r = await procolisAdapter.trackParcel('REF-1', creds, ctx(s.fetchFn, 'https://procolis.com/api_v1'));
    expect(r).toEqual({ rawStatus: 'Livrée', occurredAt: Date.parse('2026-12-03T18:00:00') });
    expect(s.calls[0]?.url).toBe('https://procolis.com/api_v1/lire');
    expect(s.calls[0]?.init?.method).toBe('POST');
    expect(s.calls[0]?.init?.headers).toMatchObject({ token: 'tok', key: 'k' });
    expect(JSON.parse(String(s.calls[0]?.init?.body))).toEqual({ Colis: [{ Tracking: 'REF-1' }] });
    expect(procolisAdapter.normalizeStatus('Livrée')).toBe('delivered');
    expect(procolisAdapter.normalizeStatus('Retour Livreur')).toBe('returned');
  });
});

describe('noest', () => {
  const creds = { apiToken: 'noest-token-1', userGuid: 'GUID1234' };

  it('POSTs api_token + user_guid and maps the last event_key', async () => {
    const s = spy({ 'NOE-1': { activity: [{ event_key: 'upload' }, { event_key: 'fdr_activated', date: '2026-12-04 08:00:00', commune: 'Blida' }] } });
    const r = await noestAdapter.trackParcel('NOE-1', creds, ctx(s.fetchFn, 'https://app.noest-dz.com'));
    expect(r).toEqual({ rawStatus: 'fdr_activated', occurredAt: Date.parse('2026-12-04T08:00:00'), location: 'Blida' });
    expect(s.calls[0]?.url).toBe('https://app.noest-dz.com/api/public/get/trackings/info');
    expect(JSON.parse(String(s.calls[0]?.init?.body))).toEqual({ api_token: 'noest-token-1', user_guid: 'GUID1234', trackings: ['NOE-1'] });
    expect(noestAdapter.normalizeStatus('fdr_activated')).toBe('out_for_delivery');
    expect(noestAdapter.normalizeStatus('return_asked_by_customer')).toBe('returned');
    expect(noestAdapter.normalizeStatus('livred')).toBe('delivered');
  });
});

describe('maystro', () => {
  it('reads the latest numeric status and stores its label', async () => {
    const s = spy({
      results: [
        { status: 31, created_at: '2026-12-02T10:00:00Z' },
        { status: 41, created_at: '2026-12-03T10:00:00Z' },
        { status: 4, created_at: '2026-12-01T10:00:00Z' },
      ],
    });
    const r = await maystroAdapter.trackParcel('uuid-1', { apiToken: 'raw-token-xyz' }, ctx(s.fetchFn, 'https://b.maystro-delivery.com/api'));
    expect(r).toEqual({ rawStatus: 'Livré', occurredAt: Date.parse('2026-12-03T10:00:00Z') });
    expect(s.calls[0]?.url).toBe('https://b.maystro-delivery.com/api/orders/history_order/uuid-1');
    expect(s.calls[0]?.init?.headers).toMatchObject({ Authorization: 'raw-token-xyz' });
    expect(maystroAdapter.normalizeStatus('Livré')).toBe('delivered');
    expect(maystroAdapter.normalizeStatus('50')).toBe('failed');
  });
});

describe('zr', () => {
  it('reads state-history with X-Api-Key / X-Tenant', async () => {
    const s = spy([
      { newState: { name: 'confirmed' }, createdAt: '2026-12-01T08:00:00Z' },
      { newState: { name: 'outForDelivery' }, createdAt: '2026-12-02T08:00:00Z' },
    ]);
    const r = await zrAdapter.trackParcel('ZR-1', { apiKey: 'zr-api-key-1', tenantId: 'tenant-9' }, ctx(s.fetchFn, 'https://api.zrexpress.app'));
    expect(r).toEqual({ rawStatus: 'outForDelivery', occurredAt: Date.parse('2026-12-02T08:00:00Z') });
    expect(s.calls[0]?.url).toBe('https://api.zrexpress.app/api/v1/parcels/ZR-1/state-history');
    expect(s.calls[0]?.init?.headers).toMatchObject({ 'X-Api-Key': 'zr-api-key-1', 'X-Tenant': 'tenant-9' });
    expect(zrAdapter.normalizeStatus('outForDelivery')).toBe('out_for_delivery');
  });
});

describe('credentials', () => {
  it('rejects incomplete credentials per platform', () => {
    expect(() => ecotrackAdapter.parseCredentials({ apiToken: '' })).toThrow();
    expect(() => noestAdapter.parseCredentials({ apiToken: 'noest-token-1' })).toThrow();
    expect(() => procolisAdapter.parseCredentials({ token: 'a' })).toThrow();
    expect(zrAdapter.parseCredentials({ apiKey: ' zr-api-key-1 ', tenantId: 'tenant-9' })).toEqual({ apiKey: 'zr-api-key-1', tenantId: 'tenant-9' });
  });
});
