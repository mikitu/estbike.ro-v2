import { z } from 'zod';
import { submission } from '../requests/contracts';

export const captchaAction = 'service_request_submit';
export const maxAttachments = 5;
export const maxAttachmentBytes = 10 * 1024 * 1024;
export const universe = z.enum(['moto', 'velo', 'atv-ssv', 'snow', 'marine']);
export const typesByUniverse = {
  moto: ['motocicletă', 'scuter'], velo: ['bicicletă', 'e-bike'], 'atv-ssv': ['ATV', 'SSV'],
  snow: ['snowmobil'], marine: ['jet ski', 'ambarcațiune'],
} as const;

const legacy = submission.options[1];
const date = legacy.shape.preferredDate;
const manual = legacy.shape.vehicle.extend({
  year: z.string().regex(/^\d{4}$/).optional(),
});
export const publicServiceInput = legacy.pick({
  categoryId: true, description: true, notes: true, contact: true, preferredDate: true,
}).extend({
  universe,
  vehicle: z.discriminatedUnion('method', [
    z.strictObject({ method: z.literal('catalogue'), variantId: z.uuid(), type: manual.shape.type }),
    z.strictObject({ method: z.literal('manual'), ...manual.shape }),
    z.strictObject({ method: z.literal('garage'), savedVehicleId: z.uuid() }),
  ]),
  workshopLocationId: z.uuid(),
  alternativeDate: date.optional(),
  flexibleDate: z.boolean(),
  captchaToken: z.string().min(1).max(4096),
  sendCopy: z.boolean().optional(),
}).refine(input => !input.sendCopy || Boolean(input.contact.email), {
  path: ['contact', 'email'], message: 'Introdu o adresă de e-mail pentru a primi copia.',
});

export const publicServiceReceipt = z.object({
  id: z.uuid(), reference: z.string(), status: z.literal('awaiting_confirmation'), createdAt: z.iso.datetime(),
  copyStatus: z.enum(['pending', 'sent', 'failed']).optional(),
});
export const publicServiceLocation = z.object({ id: z.uuid(), name: z.string(), address: z.string().nullable() });
export const publicServiceVariant = z.object({
  id: z.uuid(), manufacturerId: z.uuid(), manufacturer: z.string(), vehicleId: z.uuid(),
  model: z.string(), year: z.number().int(), configuration: z.string(),
});
export const serviceAttachment = z.object({ id: z.uuid(), filename: z.string(), mime: z.string(), bytes: z.number().int() });
