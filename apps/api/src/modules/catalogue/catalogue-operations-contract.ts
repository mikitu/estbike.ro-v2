import { z } from 'zod';
import { canonicalId, label, pageQuery } from '../../core/commercial';

export const catalogueUniverse = z.enum(['moto', 'velo', 'atv-ssv', 'snow', 'marine']);
export const catalogueStatus = z.enum(['published', 'draft', 'unpublished', 'demo']);
export const catalogueSort = z.enum(['name', 'name-desc', 'code', 'brand', 'category', 'status']);
export const catalogueIssue = z.enum(['missing-photo', 'missing-description', 'missing-sku']);
export const catalogueQuery = pageQuery.extend({
  q: z.string().trim().max(120).optional(),
  categoryId: canonicalId.optional(), descendants: z.enum(['1']).optional(), brandId: canonicalId.optional(),
  productId: canonicalId.optional(), universe: catalogueUniverse.optional(), status: catalogueStatus.optional(), scope: z.enum(['operational', 'demo', 'all']).optional(),
  smartBill: z.enum(['matched', 'not_found', 'conflict', 'unchecked']).optional(),
  supplierId: canonicalId.optional(), stock: z.enum(['positive', 'zero', 'unknown']).optional(),
  gtin: z.enum(['missing', 'present']).optional(), issue: catalogueIssue.optional(), sort: catalogueSort.optional(),
});

export function validGtin(value: string) {
  if (!/^(?:\d{8}|\d{12,14})$/.test(value) || /^0+$/.test(value)) return false;
  const digits = [...value].reverse().map(Number);
  return digits.reduce((sum, digit, i) => sum + digit * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

export const catalogueIdentity = z.strictObject({
  gtin: z.string().trim().refine(validGtin, 'Invalid GS1 GTIN').nullable(),
  mpn: label.nullable(),
  expectedVersion: z.number().int().positive(),
});
export const catalogueTarget = z.strictObject({ id: canonicalId, version: z.number().int().positive() });
const targetList = z.array(catalogueTarget).min(1).max(100).refine(items => new Set(items.map(item => item.id)).size === items.length);
export const catalogueBulk = z.strictObject({
  targets: targetList,
  change: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('category'), categoryId: canonicalId }),
    z.strictObject({ type: z.literal('brand'), brandId: canonicalId }),
    z.strictObject({ type: z.literal('universes'), universeIds: z.array(catalogueUniverse).max(5).refine(ids => new Set(ids).size === ids.length) }),
    z.strictObject({ type: z.literal('convertDemo'), categoryId: canonicalId.optional(), brandId: canonicalId.optional() }),
    z.strictObject({ type: z.literal('publish') }),
    z.strictObject({ type: z.literal('unpublish') }),
  ]),
});
const catalogueBodyFilters = catalogueQuery.extend({
  limit: z.number().int().min(1).max(100).default(25), offset: z.number().int().min(0).max(2147483647).default(0),
});
export const catalogueExport = z.strictObject({
  view: z.enum(['products', 'variants']),
  scope: z.enum(['page', 'selection']),
  filters: catalogueBodyFilters,
  ids: z.array(canonicalId).max(100).optional(),
}).refine(input => input.scope === 'page' ? !input.ids?.length : Boolean(input.ids?.length));
const savedFilters = catalogueBodyFilters.omit({ offset: true, q: true, productId: true }).partial().extend({
  view: z.enum(['produse', 'variante', 'completitudine', 'smartbill', 'operatiuni', 'rapoarte']).optional(),
});
const columns = z.array(z.string().regex(/^[a-z-]{1,40}$/)).max(30);
export const cataloguePreferences = z.strictObject({
  columns: z.strictObject({ produse: columns.optional(), variante: columns.optional() }).optional(),
  views: z.array(z.strictObject({ id: canonicalId, name: z.string().trim().min(1).max(60), filters: savedFilters, columns: columns.optional() })).max(20).optional(),
  defaultView: canonicalId.optional(),
});
export const cataloguePreferenceWrite = z.strictObject({
  revision: z.number().int().nonnegative(), configuration: cataloguePreferences,
});
export const priceProjection = z.object({ currency: z.enum(['RON', 'EUR']), min: z.string(), max: z.string() });
export const workStatus = z.enum(['draft', 'unpublished', 'published']);
export const catalogueRecord = z.object({
  id: canonicalId, version: z.number().int(), name: z.string(), slug: z.string(), code: z.string().nullable(),
  brand: z.string().nullable(), category: z.string(), demoBrand: z.boolean(), demoCategory: z.boolean(), status: workStatus, isDemo: z.boolean(),
  skuCount: z.number().int(), matchedVariant: z.object({ id: canonicalId, sku: z.string() }).nullable(), image: z.string().nullable(), prices: z.array(priceProjection).nullable(),
  physical: z.string().nullable(), supplierCount: z.number().int().nullable(), issues: z.array(catalogueIssue), preview: z.boolean(),
});
export const catalogueTradeItem = z.object({
  id: canonicalId, productId: canonicalId, version: z.number().int(), product: z.string(), label: z.string(),
  sku: z.string(), gtin: z.string().nullable(), mpn: z.string().nullable(), size: z.string().nullable(), colour: z.string().nullable(),
  brand: z.string().nullable(), image: z.string().nullable(), prices: z.array(priceProjection).nullable(),
  smartBill: z.object({
    status: z.enum(['matched', 'not_found', 'conflict']), externalReference: z.string().nullable(),
    verifiedAt: z.iso.datetime({ offset: true }),
  }).nullable(),
  physical: z.string().nullable(), suppliers: z.array(z.string()).nullable(), status: workStatus, isDemo: z.boolean(),
});
export const catalogueMetrics = z.object({
  products: z.number().int(), published: z.number().int(), drafts: z.number().int(), withdrawn: z.number().int(),
  demoProducts: z.number().int(), variants: z.number().int(),
  withoutGtin: z.number().int(), withoutPhoto: z.number().int(), withoutSku: z.number().int(),
  visible: z.object({
    products: z.number().int(), published: z.number().int(), drafts: z.number().int(),
    variants: z.number().int(), withoutGtin: z.number().int(),
  }),
});
export const catalogueJob = z.object({
  previewId: canonicalId.nullable(),
  eligible: z.boolean(),
  items: z.array(z.object({ id: canonicalId, name: z.string(), issue: z.string().nullable() })),
  count: z.number().int(),
});
export const catalogueFiles = z.object({ filename: z.string(), csv: z.string(), count: z.number().int() });
export const cataloguePreferenceResult = z.object({ revision: z.number().int(), configuration: cataloguePreferences });
export const catalogueChangedIdentity = z.object({ id: canonicalId, productId: canonicalId, version: z.number().int() });
export const cataloguePage = <T extends z.ZodType>(item: T) => z.object({
  items: z.array(item), total: z.number().int(), limit: z.number().int(), offset: z.number().int(), hasMore: z.boolean(),
});

export const catalogueBulkExecute = catalogueBulk.extend({ requestId: canonicalId });
export const catalogueBulkRun = z.object({
  id: canonicalId, actor: z.string(), operation: z.string(), count: z.number().int(), createdAt: z.iso.datetime({ offset: true }),
});

export const smartBillCatalogueStatus = z.object({
  status: z.enum(['available', 'unavailable']), reason: z.literal('provider_not_configured').nullable(), identity: z.literal('gtin'),
});

export const supplierMapping = z.strictObject({
  supplierId: canonicalId, supplierSku: label.nullable(), supplierReference: label.nullable(),
  expectedVersion: z.number().int().positive(),
});

export const smartBillVerify = z.strictObject({ expectedVersion: z.number().int().positive() });
export const smartBillVerification = z.object({
  status: z.enum(['matched', 'not_found', 'conflict']), externalReference: z.string().nullable(),
});
