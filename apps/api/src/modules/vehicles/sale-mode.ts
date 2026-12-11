import { z } from 'zod';

export const vehicleLeadMode = z.enum(['quote_required', 'availability_confirmation', 'enquiry_only']);
export type VehicleLeadMode = z.infer<typeof vehicleLeadMode>;
export const storedVehicleSaleMode = vehicleLeadMode.or(z.literal('direct_purchase'));

export function publicVehicleSaleMode(mode: VehicleLeadMode | 'direct_purchase'): VehicleLeadMode {
  return mode === 'direct_purchase' ? 'quote_required' : mode;
}
