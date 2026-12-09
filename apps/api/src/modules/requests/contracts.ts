import { z } from 'zod';

export const kind = z.enum(['vehicle-enquiry', 'appointment']);
export const status = z.enum([
  'requested', 'awaiting_confirmation', 'confirmed', 'in_progress', 'completed', 'cancelled',
]);
export type RequestStatus = z.infer<typeof status>;

const isDatabaseText = (value: string) => !/[\u0000\uD800-\uDFFF]/u.test(value);
const text = (max: number) => z.string().trim().min(1).max(max).refine(isDatabaseText);
const phone = z.string().trim().max(25)
  .refine(value => /^\+?\d{7,15}$/.test(value.replace(/[\s().-]/g, '')), 'Număr de telefon invalid');
const email = z.string().trim().max(120).pipe(z.email()).optional();
const date = z.iso.date().refine(value => value.slice(0, 4) >= '1000', 'Dată calendaristică invalidă');
const contextKey = z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/);
const contextValue = z.union([z.string().max(4000).refine(isDatabaseText), z.number()]);

export const submission = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('vehicle-enquiry'),
    enquiryType: z.literal('quote'),
    contact: z.strictObject({
      name: text(100),
      phone: z.union([phone, z.literal('')]).optional(),
      email,
    }).refine(value => value.phone || value.email, 'Completează telefonul sau adresa de email'),
    context: z.record(contextKey, contextValue)
      .refine(value => Object.keys(value).length <= 40, 'Prea multe câmpuri în context'),
    message: text(700).optional(),
  }),
  z.strictObject({
    kind: z.literal('appointment'),
    vehicle: z.strictObject({
      type: z.enum(['motocicletă', 'scuter', 'bicicletă', 'e-bike', 'ATV', 'SSV', 'snowmobil', 'jet ski', 'ambarcațiune', 'alt']),
      manufacturer: text(120),
      model: text(120),
      year: text(20).optional(),
      version: text(120).optional(),
      engine: text(120).optional(),
    }),
    vehicleId: text(128).optional(),
    categoryId: z.enum(['intretinere', 'frane', 'suspensie', 'diagnoza', 'upgrade', 'sezonier', 'alta']),
    description: text(4000),
    notes: text(4000).optional(),
    preferredDate: date,
    workshopLocationId: text(128).optional(),
    contact: z.strictObject({ name: text(100), phone, email }),
  }),
]);

const unsigned = z.string().regex(/^\d+$/).transform(Number);
export const filters = z.strictObject({
  kind: kind.optional(),
  status: status.optional(),
  limit: unsigned.pipe(z.number().int().min(1).max(100)).prefault('25'),
  offset: unsigned.pipe(z.number().int().min(0).max(2147483647)).prefault('0'),
});
export const statusUpdate = z.strictObject({
  status,
  expectedVersion: z.number().int().min(1).max(2147483647),
  note: text(1000).optional(),
  confirmedDate: date.nullable().optional(),
});
export const idempotencyKey = z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/).optional();

export type Submission = z.infer<typeof submission>;
export type Filters = z.infer<typeof filters>;
export type StatusUpdate = z.infer<typeof statusUpdate>;
