export type NotificationChannel = 'sms' | 'whatsapp';

export interface NotificationMessage {
  channel: NotificationChannel;
  to: string; // +213…
  template: 'order_confirmed' | 'out_for_delivery' | 'delivered' | 'custom';
  params: Record<string, string>;
}

export interface NotificationProvider {
  name: string;
  send(message: NotificationMessage): Promise<{ ok: true; providerMessageId: string } | { ok: false; error: string }>;
}

const TEMPLATES: Record<NotificationMessage['template'], (p: Record<string, string>) => string> = {
  order_confirmed: (p) => `تم تأكيد طلبيتك ${p.order ?? ''}. شكراً لثقتك!`,
  out_for_delivery: (p) => `طلبيتك ${p.order ?? ''} في الطريق إليك اليوم. جهّز المبلغ ${p.total ?? ''} دج.`,
  delivered: (p) => `تم تسليم طلبيتك ${p.order ?? ''}. شكراً!`,
  custom: (p) => p.text ?? '',
};

export function renderTemplate(message: NotificationMessage): string {
  return TEMPLATES[message.template](message.params);
}

/** Records messages in memory instead of sending them. */
export function createMockProvider(): NotificationProvider & { sent: { message: NotificationMessage; text: string }[] } {
  const sent: { message: NotificationMessage; text: string }[] = [];
  return {
    name: 'mock',
    sent,
    async send(message) {
      if (!/^\+213[567]\d{8}$/.test(message.to)) return { ok: false, error: 'invalid_recipient' };
      sent.push({ message, text: renderTemplate(message) });
      return { ok: true, providerMessageId: `mock-${sent.length}` };
    },
  };
}
