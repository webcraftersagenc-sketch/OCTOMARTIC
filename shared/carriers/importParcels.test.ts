import { describe, expect, it } from 'vitest';
import { ecotrackAdapter } from './platforms/ecotrack';
import { ecotrackListParcels, parseEcotrackOrder } from './importParcels';
import type { FetchFn } from './types';

const row = {
  tracking: 'ECTEST0001',
  reference: null,
  client: 'Client Test',
  phone: '0550000000',
  adresse: 'Centre ville',
  stop_desk: 1,
  wilaya_id: 22,
  montant: '2300',
  tarif_prestation: '450',
  created_at: '2026-12-02 10:59:24',
  last_updated_at: '2026-12-03 18:10:36',
  products: 'Produit',
  status: 'encaissé_non_payé',
  global_status: 'livre',
};

describe('EcoTrack parcel import', () => {
  it('maps an order row', () => {
    expect(parseEcotrackOrder(row)).toMatchObject({ tracking: 'ECTEST0001', wilayaCode: 22, stopDesk: true, amount: 2300, carrierFee: 450, rawStatus: 'encaissé_non_payé' });
    expect(parseEcotrackOrder({ tracking: '' })).toBeNull();
  });

  it('understands underscore statuses', () => {
    expect(ecotrackAdapter.normalizeStatus('encaissé_non_payé')).toBe('delivered');
    expect(ecotrackAdapter.normalizeStatus('attempt_delivery')).toBe('out_for_delivery');
  });

  it('follows pagination', async () => {
    const pages: string[] = [];
    const fetchFn: FetchFn = async (url) => {
      pages.push(url);
      const page = Number(new URL(url).searchParams.get('page'));
      return new Response(JSON.stringify({ current_page: page, last_page: 2, data: [{ ...row, tracking: `T${page}` }] }), { status: 200 });
    };
    const list = await ecotrackListParcels({ apiToken: 'x'.repeat(20) }, { baseUrl: 'https://w.ecotrack.dz', fetchFn });
    expect(list.map((p) => p.tracking)).toEqual(['T1', 'T2']);
    expect(pages).toHaveLength(2);
  });
});
