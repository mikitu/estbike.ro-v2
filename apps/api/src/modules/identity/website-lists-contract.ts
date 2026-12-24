import { z } from 'zod';

const itemId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,127}$/);
const favoriteId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,191}$/);
const text = z.string().trim().min(1).max(120);
const date = z.iso.date();
const instant = z.iso.datetime({ offset: true });

const vehicle = z.strictObject({
  id: itemId,
  type: z.enum(['motocicletă', 'scuter', 'bicicletă', 'e-bike', 'ATV', 'SSV', 'snowmobil', 'jet ski', 'ambarcațiune', 'alt']),
  manufacturer: text,
  model: text,
  year: z.string().regex(/^\d{4}$/).optional(),
  version: text.optional(),
  engine: text.optional(),
  definitionId: itemId.optional(),
  nickname: text.optional(),
  mileageKm: z.number().min(0).max(10_000_000).optional(),
  engineHours: z.number().min(0).max(1_000_000).optional(),
  purchaseDate: date.optional(),
  lastServiceDate: date.optional(),
  image: z.string().max(300).regex(/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:avif|webp|png|jpe?g)$/i).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  createdAt: instant.optional(),
  updatedAt: instant.optional(),
});
const slot = z.string().regex(/^[a-z][a-z0-9-]{0,39}$/);
const kitConfig = z.strictObject({
  version: z.literal(1),
  universe: z.enum(['moto', 'velo', 'atv-ssv', 'snow', 'marine']),
  activity: slot,
  season: z.enum(['primavara', 'vara', 'toamna', 'iarna', 'tot-anul']),
  experience: z.enum(['incepator', 'intermediar', 'avansat']),
  budget: z.number().int().min(100).max(5_000_000),
  mode: z.enum(['strict', 'target']),
  level: z.enum(['premium', 'balanced', 'budget']),
  sizes: z.strictObject({
    helmet: text.optional(), jacket: text.optional(), trousers: text.optional(),
    gloves: text.optional(), footwear: text.optional(),
  }),
  owned: z.array(slot).max(20),
  enabled: z.array(slot).max(20),
  omitted: z.array(slot).max(20),
  excluded: z.array(itemId).max(20),
  choices: z.record(slot, z.strictObject({
    productId: itemId, variantId: itemId.optional(), automatic: z.literal(true).optional(),
  })).refine(value => Object.keys(value).length <= 20, 'Too many kit choices'),
  vehicleId: itemId.optional(),
  definitionId: itemId.optional(),
  vehicleVariantId: itemId.optional(),
});
const kit = z.strictObject({
  id: itemId, name: z.string().trim().min(1).max(70), config: kitConfig, total: z.number().int().nonnegative(),
  updatedAt: instant,
});

export const savedLists = z.object({
  accountId: z.uuid(),
  vehicles: z.array(vehicle),
  favorites: z.array(favoriteId),
  kits: z.array(kit),
});

const change = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('vehicle'), item: vehicle, keepExisting: z.literal(true).optional() }),
  z.strictObject({ kind: z.literal('kit'), item: kit, keepExisting: z.literal(true).optional() }),
  z.strictObject({ kind: z.literal('favorite'), id: favoriteId, saved: z.boolean() }),
  z.strictObject({ kind: z.literal('removeVehicle'), id: itemId }),
  z.strictObject({ kind: z.literal('removeKit'), id: itemId }),
]);

export const savedListChanges = z.strictObject({
  accountId: z.uuid(),
  changeId: z.uuid(),
  changes: z.array(change).min(1).max(50),
});

export type SavedLists = z.infer<typeof savedLists>;
export type SavedListChanges = z.infer<typeof savedListChanges>;
