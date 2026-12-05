import { describe, expect, it } from 'vitest';
import { cheapestByWilaya, parseEcotrackFees, parseYalidineFee, yalidineFees } from './fees';

describe('carrier price lists', () => {
  it('parses the EcoTrack fees response', () => {
    // Shape returned by a live EcoTrack account (values trimmed).
    const body = {
      livraison: [
        { wilaya_id: 1, tarif: '1200', tarif_stopdesk: '900' },
        { wilaya_id: 16, tarif: '700', tarif_stopdesk: '400' },
        { wilaya_id: 33, tarif: '0', tarif_stopdesk: '' },
        { wilaya_id: 99, tarif: '500', tarif_stopdesk: '300' },
      ],
      pickup: [],
      retours: [
        { wilaya_id: 1, tarif: '300', tarif_stopdesk: '300' },
        { wilaya_id: 16, tarif: '150', tarif_stopdesk: '150' },
      ],
      poids: { livraison: { surfacturation_a_domicile_DA: '85' } },
    };
    expect(parseEcotrackFees(body)).toEqual([
      { wilayaCode: 1, home: 1200, stopdesk: 900, returnFee: 300 },
      { wilayaCode: 16, home: 700, stopdesk: 400, returnFee: 150 },
    ]);
    expect(parseEcotrackFees(null)).toEqual([]);
  });

  it('keeps the lowest commune price for a Yalidine wilaya', () => {
    const body = {
      retour_fee: 250,
      per_commune: {
        '1601': { commune_name: 'Alger Centre', express_home: 550, express_desk: 400 },
        '1602': { commune_name: 'Sidi Mhamed', express_home: 500, express_desk: null },
      },
    };
    expect(parseYalidineFee(body, 16)).toEqual({ wilayaCode: 16, home: 500, stopdesk: 400, returnFee: 250 });
    expect(parseYalidineFee({ per_commune: {} }, 16)).toBeNull();
  });

  it('asks Yalidine once per destination with the account headers', async () => {
    const calls: string[] = [];
    const fetchFn = async (url: string, init?: RequestInit) => {
      calls.push(url);
      expect(new Headers(init?.headers).get('X-API-ID')).toBe('id');
      const to = Number(new URL(url).searchParams.get('to_wilaya_id'));
      const body = to === 2 ? { per_commune: { a: { express_home: 600, express_desk: 450 } }, retour_fee: 200 } : { per_commune: {} };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    const fees = await yalidineFees({ apiId: 'id', apiToken: 'tok' }, { baseUrl: 'https://api.test', fetchFn, fromWilaya: 16, pauseMs: 0 });
    expect(calls).toHaveLength(58);
    expect(calls[0]).toBe('https://api.test/v1/fees/?from_wilaya_id=16&to_wilaya_id=1');
    expect(fees).toEqual([{ wilayaCode: 2, home: 600, stopdesk: 450, returnFee: 200 }]);
  });

  it('finds the cheapest carrier per wilaya', () => {
    const best = cheapestByWilaya(
      [
        { carrier: 'a', fees: [{ wilayaCode: 16, home: 700, stopdesk: 400, returnFee: null }] },
        { carrier: 'b', fees: [{ wilayaCode: 16, home: 650, stopdesk: null, returnFee: null }] },
      ],
      'home',
    );
    expect(best.get(16)).toEqual({ carrier: 'b', price: 650 });
  });
});
