import type { ShippingStatus } from '../statuses';
import { normalizeRawStatus } from './statusMap';

/**
 * Keyword fallback for raw statuses no table lists yet (new wording, ZR state names).
 * Order matters: "en livraison" must not read as "livré", returns win over everything.
 */
export function guessStatus(raw: string): ShippingStatus | null {
  // Split camelCase / snake / kebab state names (e.g. "outForDelivery") before folding.
  const f = normalizeRawStatus(raw.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' '));
  if (!f) return null;
  const has = (...words: string[]) => words.some((w) => f.includes(w));
  if (has('retour', 'return')) return 'returned';
  if (has('annul', 'cancel', 'perdu', 'lost', 'echec', 'failed')) return 'failed';
  if (has('en livraison', 'sorti', 'out for', 'dispatched to driver', 'with driver', 'tentative', 'attempt', 'sans reponse')) return 'out_for_delivery';
  if (has('livre', 'delivered', 'encaiss', 'payed', 'paid')) return 'delivered';
  if (has('transit', 'hub', 'centre', 'center', 'bureau', 'wilaya', 'vers ', 'transfer', 'suspend', 'reporte', 'attente', 'bloque')) return 'in_transit';
  if (has('expedie', 'shipped', 'ramasse', 'picked', 'collect')) return 'shipped';
  if (has('prepar', 'pret', 'ready', 'cree', 'created', 'upload', 'pending', 'validation')) return 'not_shipped';
  return null;
}

/** Exact table first, then keywords. */
export function withGuess(exact: (raw: string) => ShippingStatus | null): (raw: string) => ShippingStatus | null {
  return (raw) => exact(raw) ?? guessStatus(raw);
}
