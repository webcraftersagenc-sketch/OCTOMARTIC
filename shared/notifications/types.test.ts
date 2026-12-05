import { describe, expect, it } from 'vitest';
import { createMockProvider } from './types';

describe('mock notification provider', () => {
  it('records sent messages with rendered text', async () => {
    const p = createMockProvider();
    const r = await p.send({ channel: 'sms', to: '+213551234567', template: 'out_for_delivery', params: { order: '#1', total: '2500' } });
    expect(r).toEqual({ ok: true, providerMessageId: 'mock-1' });
    expect(p.sent[0]?.text).toContain('#1');
    expect(p.sent[0]?.text).toContain('2500');
  });
  it('rejects invalid recipients', async () => {
    const p = createMockProvider();
    expect(await p.send({ channel: 'sms', to: '0551', template: 'custom', params: {} })).toEqual({ ok: false, error: 'invalid_recipient' });
    expect(p.sent).toHaveLength(0);
  });
});
