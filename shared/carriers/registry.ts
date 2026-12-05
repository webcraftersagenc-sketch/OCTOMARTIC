import type { CarrierAdapter, CarrierId } from './types';
import { yalidineAdapter } from './yalidine';

// Each adapter has its own credential type; the registry erases it at the boundary.
export const CARRIERS: Record<CarrierId, CarrierAdapter<unknown>> = {
  yalidine: yalidineAdapter as CarrierAdapter<unknown>,
};

export function detectCarrier(company: string | null | undefined): CarrierId | null {
  if (!company) return null;
  return /yalidine/i.test(company) ? 'yalidine' : null;
}
