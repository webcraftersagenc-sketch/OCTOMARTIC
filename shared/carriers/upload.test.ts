import { describe, expect, it } from 'vitest';
import { CarrierError, type FetchFn } from './types';
import { checkDraft, ecotrackCreateParcel, localPhone, yalidineCreateParcel, type ParcelDraft } from './upload';

const draft: ParcelDraft = {
  reference: 'M-ABC123',
  customerName: 'Amine Ben Ali',
  phone: '+213661223344',
  address: 'Cité 200 logements',
  wilayaCode: 16,
  communeName: 'Bab Ezzouar',
  codAmount: 4100,
  products: '1x Montre classique',
  stopDesk: false,
  originWilayaCode: 31,
};

function fakeFetch(status: number, body: unknown, seen: { url?: string; init?: RequestInit }): FetchFn {
  return async (url, init) => {
    seen.url = url;
    seen.init = init;
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
}

describe('parcel upload', () => {
  it('normalizes phones to the local format', () => {
    expect(localPhone('+213 661 22 33 44')).toBe('0661223344');
    expect(localPhone('0551234567')).toBe('0551234567');
    expect(localPhone('12345')).toBeNull();
  });

  it('checks required fields before calling a carrier', () => {
    expect(checkDraft(draft)).toBeNull();
    expect(checkDraft({ ...draft, communeName: ' ' })).toBe('commune_required');
    expect(checkDraft({ ...draft, originWilayaCode: 0 })).toBe('origin_required');
  });

  it('creates a Yalidine parcel and returns the tracking', async () => {
    const seen: { url?: string; init?: RequestInit } = {};
    const fetchFn = fakeFetch(200, { 'M-ABC123': { success: true, order_id: 'M-ABC123', tracking: 'yal-123ABC', label: 'https://x' } }, seen);
    const tracking = await yalidineCreateParcel(draft, { apiId: 'id', apiToken: 'tok' }, { baseUrl: 'https://api.yalidine.app', fetchFn });
    expect(tracking).toBe('yal-123ABC');
    expect(seen.url).toBe('https://api.yalidine.app/v1/parcels/');
    const sent = JSON.parse(String(seen.init?.body)) as Record<string, unknown>[];
    expect(sent[0]).toMatchObject({ order_id: 'M-ABC123', firstname: 'Amine', familyname: 'Ben Ali', contact_phone: '0661223344', to_wilaya_name: 'Alger', from_wilaya_name: 'Oran', price: 4100, freeshipping: true });
    const headers = (seen.init?.headers ?? {}) as Record<string, string>;
    expect(headers['X-API-TOKEN']).toBe('tok');
  });

  it('surfaces the Yalidine refusal message', async () => {
    const fetchFn = fakeFetch(200, { 'M-ABC123': { success: false, message: 'commune introuvable' } }, {});
    await expect(yalidineCreateParcel(draft, { apiId: 'id', apiToken: 'tok' }, { baseUrl: 'b', fetchFn })).rejects.toThrow('commune introuvable');
  });

  it('creates an EcoTrack order', async () => {
    const seen: { url?: string; init?: RequestInit } = {};
    const fetchFn = fakeFetch(200, { success: true, tracking: 'ECS7XU2' }, seen);
    const tracking = await ecotrackCreateParcel(draft, { apiToken: 'secret-token-123' }, { baseUrl: 'https://dhd.ecotrack.dz', fetchFn });
    expect(tracking).toBe('ECS7XU2');
    expect(seen.url).toBe('https://dhd.ecotrack.dz/api/v1/create/order');
    expect(JSON.parse(String(seen.init?.body))).toMatchObject({ code_wilaya: 16, montant: 4100, telephone: '0661223344', type: 1, stop_desk: 0 });
  });

  it('maps EcoTrack validation errors and bad tokens', async () => {
    const invalid = fakeFetch(422, { message: 'The given data was invalid.', errors: { commune: ['La commune est invalide'] } }, {});
    await expect(ecotrackCreateParcel(draft, { apiToken: 'x'.repeat(12) }, { baseUrl: 'b', fetchFn: invalid })).rejects.toThrow('La commune est invalide');
    const unauthorized = fakeFetch(401, {}, {});
    await expect(ecotrackCreateParcel(draft, { apiToken: 'x'.repeat(12) }, { baseUrl: 'b', fetchFn: unauthorized })).rejects.toBeInstanceOf(CarrierError);
  });
});
