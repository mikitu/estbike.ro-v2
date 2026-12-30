import { z } from 'zod';
import { canonicalId, pageQuery } from '../../core/commercial';

export const fitmentVerdict = z.enum(['compatible', 'conditional', 'incompatible', 'unknown']);
export const verification = z.enum(['pending', 'verified', 'rejected']);
export const origin = z.enum(['oem', 'aftermarket', 'unconfirmed']);
const year = z.number().int().min(1900).max(2200);
const ids = z.array(canonicalId).max(200);
const limitText = (max: number) => z.string().trim().min(1).max(max);

export const fitmentInput = z.strictObject({
  productId: canonicalId,
  productVariantId: canonicalId.nullable(),
  applicability: z.enum(['model', 'configurations', 'years']),
  configurationIds: ids,
  excludedConfigurationIds: ids,
  fromYear: year.nullable(),
  toYear: year.nullable(),
  verdict: fitmentVerdict,
  origin,
  usage: z.enum(['accessory', 'consumable']),
  conditions: limitText(1000).nullable(),
  exclusions: limitText(1000).nullable(),
  requiredComponentIds: z.array(canonicalId).max(12),
  evidenceType: z.enum(['manufacturer_catalogue', 'supplier_document', 'workshop_test', 'other']),
  evidence: limitText(400),
  documentId: canonicalId.nullable(),
  documentPage: z.number().int().positive().max(10000).nullable(),
  notes: limitText(1000).nullable(),
}).superRefine((input, context) => {
  const fail = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if ((input.applicability === 'configurations') !== Boolean(input.configurationIds.length))
    fail('configurationIds', 'Select configurations only for explicit configuration applicability');
  if (input.applicability === 'years'
    ? input.fromYear === null || input.toYear === null || input.fromYear > input.toYear
    : input.fromYear !== null || input.toYear !== null)
    fail('fromYear', 'Specify an ordered model-year range only for year applicability');
  if ((input.verdict === 'conditional' && !input.conditions) ||
      (input.verdict === 'compatible' && (input.conditions || input.exclusions || input.requiredComponentIds.length)))
    fail('conditions', 'Choose conditional compatibility and document the installation requirements');
  if (input.documentPage !== null && !input.documentId) fail('documentPage', 'Select a document version');
});
export type FitmentInput = z.infer<typeof fitmentInput>;
export const fitmentRevision = z.strictObject({ expectedRevision: canonicalId, fitment: fitmentInput });
export const fitmentReview = z.strictObject({
  expectedRevision: canonicalId, status: z.enum(['verified', 'rejected']), reason: limitText(400),
});
export const fitmentQuery = pageQuery.extend({
  demo: z.enum(['true','false']).optional(),
  q: limitText(120).optional(), configurationId: canonicalId.optional(), categoryId: canonicalId.optional(),
  verdict: fitmentVerdict.optional(), verification: verification.optional(),
  view: z.enum(['oem', 'aftermarket', 'consumable', 'review']).optional(),
});
export type FitmentQuery = z.infer<typeof fitmentQuery>;
export const fitmentConfiguration = z.object({ id: canonicalId, name: z.string(), year });
export const fitmentProduct = z.object({
  productId: canonicalId, productVariantId: canonicalId.nullable(), product: z.string(), slug: z.string(),
  sku: z.string().nullable(), ean: z.string().nullable(), brand: z.string().nullable(),
  categoryId: canonicalId, category: z.string(), image: z.string().nullable(), demo: z.boolean(),
});
export const fitmentRecord = fitmentProduct.extend({
  id: canonicalId, revision: canonicalId, configurations: z.array(fitmentConfiguration),
  origin, declaredOrigin: origin, usage: z.enum(['accessory', 'consumable']), verification, verdict: fitmentVerdict,
  evidence: z.string(), evidenceType: z.enum(['manufacturer_catalogue', 'supplier_document', 'workshop_test', 'other']),
  applicability: z.enum(['model', 'configurations', 'years']), fromYear: year.nullable(), toYear: year.nullable(),
  excludedConfigurationIds: ids, requiredComponentIds: ids,
  requiredComponents: z.array(z.object({id:canonicalId,label:z.string()})), conditions: z.string().nullable(),
  exclusions: z.string().nullable(), notes: z.string().nullable(), documentId: canonicalId.nullable(),
  documentTitle: z.string().nullable(), documentPage: z.number().nullable(), reviewReason: z.string().nullable(),
  reviewer: z.string().nullable(), reviewedAt: z.iso.datetime({ offset: true }).nullable(),
  oemReference: z.string().nullable(), conflictEvidence: z.string().nullable(),
  demoReview: z.boolean(), archived: z.boolean(),
});
export const fitmentDirectory = z.object({
  items: z.array(fitmentRecord), offset: z.number(), limit: z.number(), total: z.number(), hasMore: z.boolean(),
  configurations: z.array(fitmentConfiguration), categories: z.array(z.object({ id: canonicalId, name: z.string() })),
  summary: z.object({ products: z.number(), total: z.number(), oem: z.number(), aftermarket: z.number(), consumable: z.number(), review: z.number() }),
});
export const publicAccessory = fitmentProduct.pick({ productId: true, product: true, slug: true, sku: true, productVariantId: true, category: true }).extend({
  origin, verdict: z.enum(['compatible', 'conditional']), conditions: z.string().nullable(), exclusions: z.string().nullable(),
  requiredComponentIds: ids, oemReference: z.string().nullable(), amountMinor: z.string().nullable(),
  currency: z.enum(['RON']).nullable(), availableQuantity: z.number().nullable(),
});

export const fitmentOptionsQuery = pageQuery.extend({
  q: limitText(120).optional(), productId: canonicalId.optional(), variants: z.enum(['true']).optional(),
});
