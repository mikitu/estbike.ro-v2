import { experience,catalogueOption } from './manufacturer-experience';
import { z } from 'zod';
import { storedVehicleSaleMode, vehicleLeadMode } from './sale-mode';
import { attributes, canonicalId, label, pageQuery, slug } from '../../core/commercial';

export const universe = z.enum(['moto','velo','atv-ssv','snow','marine']);
export const publication = z.enum(['draft','published','archived']);
export const relationStatus = z.enum(['unknown','prospect','active','inactive']);
export const capabilities = z.enum(['showroom','sales','service','oem','parts']);
export const year = z.number().int().min(1880).max(2200);
const text = z.string().trim().max(4000);
const nullableLabel = label.nullable();
const revision = z.number().int().positive();
const date = z.iso.date();
const https = z.url({ protocol:/^https$/ }).max(1500).refine(raw => {
  const url = new URL(raw);
  return !url.username && !url.password;
});
const q = z.string().trim().max(120).regex(/^[^\x00]*$/);
const presence = z.enum(['yes','no']);
export const showroomScope = z.enum(['all','operational','demo']);
export const manufacturerSort = z.enum(['name','updated','models','listings']);
const filters = { q:q.optional(),universe:universe.optional(),status:publication.optional(),listings:presence.optional(),
  scope:showroomScope.optional() };
export const manufacturerFilters = pageQuery.extend({
  ...filters,relationship:relationStatus.optional(),country:q.optional(),models:presence.optional(),sort:manufacturerSort.optional(),
});
export const modelFilters = pageQuery.extend({
  ...filters,manufacturerId:canonicalId.optional(),discipline:q.optional(),excludeDiscipline:q.optional(),vehicleType:z.enum(['atv','ssv','utv']).optional(),generation:q.optional(),
  year:z.enum(['all']).or(z.string().regex(/^(18[89]\d|19\d{2}|20\d{2}|21\d{2}|2200)$/)).optional(),
  sort:z.enum(['name','manufacturer','updated','year']).optional(),
});
export const showroomOptionKind = z.enum(['manufacturers','models','configurations']);
export const showroomOptionUsage = z.enum(['browse','associate','listing','configuration']);
export const showroomOptionQuery = pageQuery.extend({
  q:q.optional(),scope:showroomScope.optional(),usage:showroomOptionUsage.default('browse'),selectedId:canonicalId.optional(),
});
export const showroomOption = z.object({
  id:canonicalId,label:z.string(),isDemo:z.boolean(),
  reason:z.enum(['demo','archived','listing_exists']).nullable(),logoId:canonicalId.optional(),demoLogo:z.string().optional(),
});

export const manufacturerCreate = z.strictObject({
  name:label,slug:slug.optional(),universes:z.array(universe).min(1).max(5),website:https.optional(),
  country:label.optional(),description:text.optional(),extendedDescription:text.optional(),
});
export const modelCreate = z.strictObject({
  manufacturerId:canonicalId,model:label,slug:slug.optional(),universe,
  discipline:label.optional(),description:text.optional(),
});
export const manufacturerIdentity = z.strictObject({
  experience:experience.optional(),expectedRevision:revision,name:label,slug,universes:z.array(universe).max(5),
  displayName:nullableLabel,website:https.nullable(),country:nullableLabel,description:text,extendedDescription:text,
});
export const modelIdentity = z.strictObject({
  expectedRevision:revision,...modelCreate.shape,slug,discipline:nullableLabel,description:text,extendedDescription:text,
  publicVideo:https.nullable(),
});
export const showroomSeo = z.strictObject({
  expectedRevision:revision,publicTitle:z.string().trim().max(120),seoTitle:z.string().trim().max(120),
  metaDescription:z.string().trim().max(320),publicDescription:text,socialImageId:canonicalId.nullable(),
});
export const showroomConversion = z.strictObject({ expectedRevision:revision, confirm:z.literal(true) });
export const showroomLifecycle = z.strictObject({ expectedRevision:revision,status:publication });
const relationshipFields = {status:relationStatus,authorised:z.boolean().nullable(),
  vehicles:z.boolean().nullable(),oem:z.boolean().nullable(),service:z.boolean().nullable(),
  contact:z.string().trim().max(250),notes:text,evidence:z.string().trim().max(250),
  startsOn:date.nullable(),endsOn:date.nullable(),
};
export const relationshipInput = z.strictObject({ expectedRevision:revision,...relationshipFields }).refine(value=>!value.startsOn || !value.endsOn || value.startsOn<=value.endsOn,{path:['endsOn']});
export const dealershipLocation = z.strictObject({
  expectedRevision:revision,locationId:canonicalId,capabilities:z.array(capabilities).max(5),
});
export const specificationDefinition=z.object({key:z.string(),label:z.string(),type:z.enum(['number','text']),unit:z.string().optional()});
export const typedSpecifications = z.record(z.string().max(64),z.union([z.string().trim().min(1).max(500),z.number().positive(),z.null()]));
export const customSpecifications = z.array(z.strictObject({
  label, value:z.string().trim().min(1).max(500),
})).max(50);
export const modelSpecifications = z.strictObject({
  expectedRevision:revision,values:attributes,typedValues:typedSpecifications.optional(),
  customSpecifications:customSpecifications.optional().describe('When supplied, replaces the additional specifications for this model. An empty array clears them.'),
});
export const equipment = z.array(z.object({name:label,description:z.string().trim().max(1000),source:label})).max(30);
export const support = z.object({service:text,warranty:text,source:https.nullable()});
export const modelEditorial = z.strictObject({expectedRevision:revision,equipment:equipment.optional(),support:support.optional()})
  .refine(value=>value.equipment!==undefined||value.support!==undefined,{message:'Editorial content is required'});
export const modelGeneration = z.strictObject({
  expectedRevision:revision,id:canonicalId.optional(),name:label,productionStart:year.nullable(),productionEnd:year.nullable(),
}).refine(value=>!value.productionStart || !value.productionEnd || value.productionStart<=value.productionEnd,{path:['productionEnd']});
export const modelYear = z.strictObject({ expectedRevision:revision,year,generationId:canonicalId.nullable() });
export const vehicleConfiguration = z.strictObject({
  expectedRevision:revision,label,code:slug,modelYear:year,colour:z.string().trim().min(1).max(120).nullable().optional(),specifications:attributes,typedValues:typedSpecifications.optional(),
});
export const addModelListing = z.strictObject({
  expectedRevision:revision,variantId:canonicalId,saleMode:storedVehicleSaleMode,
});

export const documentTypes = z.enum(['catalogue','brochure','technical','price_list','oem_catalogue','manual','service','warranty','agreement','certificate','bulletin','installation','other']);
export const assetKind = z.enum(['logo','image','document']);
export const mediaAuthorize = z.strictObject({
  expectedRevision:revision,kind:assetKind,title:label,
  filename:z.string().trim().min(1).max(200).regex(/^[^\x00-\x1F\x7F/\\]+$/),
  mime:z.enum(['image/png','image/jpeg','image/webp','application/pdf']),
  bytes:z.number().int().min(1).max(8388608),visibility:z.enum(['public','internal']),
  documentType:documentTypes.optional(),supersedesId:canonicalId.optional(),
});
export const mediaComplete = z.strictObject({ expectedRevision:revision,uploadId:canonicalId });
export const mediaChange = z.strictObject({ expectedRevision:revision,action:z.enum(['primary','archive']) });
export const mediaPresign = z.object({ uploadId:canonicalId,url:z.string(),fields:z.record(z.string(),z.string()) });
export const mediaItem = z.object({
  id:canonicalId,kind:assetKind,title:z.string(),filename:z.string(),mime:z.string(),
  visibility:z.enum(['public','internal']),documentType:documentTypes.nullable(),recordedAt:z.iso.datetime(),
  supersedesId:canonicalId.nullable(),supersededAt:z.iso.datetime().nullable(),archivedAt:z.iso.datetime().nullable(),
});
export const showroomKind = z.enum(['manufacturers','models','configurations']);
export const showroomAudit = z.object({ id:canonicalId,action:z.string(),actor:z.string().nullable(),recordedAt:z.iso.datetime(),changes:z.record(z.string(),z.unknown()).nullable() });
const count = z.number().int().nonnegative();
const ts = z.iso.datetime().nullable();
const summaryFields = { models:count,variants:count,listings:count,activeListings:count };
const base = { id:canonicalId,name:z.string(),slug:z.string(),publishedAt:ts,updatedAt:ts,status:publication,isDemo:z.boolean(),revision };
const brief = { ...summaryFields,documentCount:count,assetId:canonicalId.nullable() };
export const manufacturerRow = z.object({
  ...base,...brief,universes:z.array(universe),relationshipStatus:relationStatus,website:z.string().nullable(),country:z.string().nullable(),
});
export const demoImage = z.string().regex(/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)+\.(?:avif|webp|jpe?g|png)$/i).max(240);
export const modelRow = z.object({
  demoParent:z.literal('manufacturers').nullable(),
  ...base,...brief,manufacturerId:canonicalId,manufacturer:z.string(),logoId:canonicalId.nullable(),universe,
  discipline:z.string().nullable(),years:z.array(year),generations:z.array(z.string()),demoImage:demoImage.optional(),
});
export const manufacturerSummary = z.object({
  total:count,published:count,draft:count,active:count,models:count,inactive:count,attention:count,
});
export const modelSummary = z.object({ total:count,published:count,draft:count,listed:count,variants:count,disciplines:z.array(z.string()).optional(),generations:z.array(z.string()).optional() });
const profile = z.object({
  displayName:z.string().nullish(),website:z.string().nullish(),country:z.string().nullish(),
  description:z.string().nullish(),extendedDescription:z.string().nullish(),publicVideo:z.string().nullish(),
  publicTitle:z.string().optional(),seoTitle:z.string().optional(),metaDescription:z.string().optional(),
  publicDescription:z.string().optional(),socialImageId:canonicalId.nullish(),
});
const readiness = z.object({ eligible:z.boolean(),blocking:z.array(z.string()),hasPublishedModels:z.boolean() });
export const manufacturerDetail = manufacturerRow.extend({
  officialName:z.string(),slugLocked:z.boolean(),configuredUniverses:z.array(universe),profile:profile.extend({experience:experience.optional()}),experienceOptions:z.array(catalogueOption).optional(),readiness,
  relationship:z.object(relationshipFields).nullable(),
  locations:z.array(z.object({ id:canonicalId,name:z.string(),capabilities:z.array(capabilities) })),
});

export const generationRow = z.object({ id:canonicalId,name:z.string(),productionStart:year.nullable(),productionEnd:year.nullable() });
export const modelYearRow = z.object({ year,generationId:canonicalId.nullable(),inferred:z.boolean() });
export const demoVehicleEditorial = z.object({
  overviewTitle:label,summary:text,introduction:text,actionImage:demoImage.optional(),
  highlights:z.array(label).max(30),
  features:z.array(z.object({title:label,description:text,image:demoImage.optional()})).max(30),
});
export const demoVehiclePrice = z.object({amount:z.number().int().nonnegative(),currency:z.enum(['EUR','RON'])});
export const demoVehicleAvailability = z.enum(['in-stock','on-order','preorder','confirm','unavailable']);
export const demoModelContent = demoVehicleEditorial.extend({
  publicPath:z.string().regex(/^\/vehicule\/[a-z0-9-]+\/[a-z0-9-]+$/),
  brandLogo:demoImage.optional(),
  gallery:z.array(demoImage).max(30),
  variants:z.array(z.object({
    id:canonicalId,listingId:canonicalId.nullable(),version:label,year,colour:label,image:demoImage.optional(),
    availability:demoVehicleAvailability,price:demoVehiclePrice.optional(),
  })),
  accessories:z.array(z.object({
    id:canonicalId,slug,name:label,image:demoImage.optional(),price:demoVehiclePrice.optional(),
  })),
});
export const modelDetail = modelRow.extend({
  profile,readiness,slugLocked:z.boolean(),specifications:attributes,generationRows:z.array(generationRow),yearRows:z.array(modelYearRow),
  demonstration:demoModelContent.optional(),equipment,support:support.nullable(),specificationDefinitions:z.array(specificationDefinition),
  customSpecifications:customSpecifications.optional(),
});
export const configurationRow = z.object({
  id:canonicalId,label:z.string(),code:z.string(),modelYear:year,specifications:attributes,
  listingId:canonicalId.nullable(),saleMode:addModelListing.shape.saleMode.nullable(),isDemo:z.boolean(),
});
export const compatibilityRow = z.object({
  id:canonicalId,variant:z.string(),productId:canonicalId,product:z.string(),sku:z.string(),
  verdict:z.string(),evidence:z.string(),reviewedAt:z.iso.datetime(),
});

const saleMode = addModelListing.shape.saleMode;
const availability = z.enum(['available','on_order','reserved','unavailable']);
const listingPriceVisibility = z.enum(['fixed','on_request']);
const condition = z.enum(['new','demonstration','used']);
const commercialCurrency = z.enum(['RON','EUR']);
const minor = z.string().regex(/^(0|[1-9]\d{0,14})$/);
export const configurationFilters = modelFilters.omit({excludeDiscipline:true,vehicleType:true}).extend({ modelId:canonicalId.optional() });
export const listingFilters = configurationFilters.extend({
  status:publication.or(z.literal("suspended")).optional(),variantId:canonicalId.optional(),saleMode:saleMode.optional(),availability:availability.or(z.literal('unknown')).optional(),
  currency:commercialCurrency.optional(),locationId:canonicalId.optional(),attention:presence.optional(),
});
export const configurationCreate = vehicleConfiguration.omit({expectedRevision:true}).extend({modelId:canonicalId});
const commercialFields = {
  reference:nullableLabel,saleMode,amountMinor:minor.nullable(),currency:commercialCurrency.nullable(),
  priceVisibility:listingPriceVisibility.nullable(),locationId:canonicalId.nullable(),availability:availability.nullable(),
  validUntil:date.nullable(),conditions:text,vehicleCondition:condition.nullable(),
  publicTitle:z.string().trim().max(120),publicDescription:text,availabilityEvidence:z.string().trim().max(250),
};
function completePricing(value:{ amountMinor:string|null;currency:string|null;priceVisibility:string|null }) {
  return Boolean(value.amountMinor)===Boolean(value.currency) && (value.priceVisibility!=='fixed'||value.amountMinor!==null);
}
export const listingCreate = z.strictObject({variantId:canonicalId,...commercialFields,saleMode:vehicleLeadMode}).refine(completePricing,{path:['amountMinor']});
export const listingUpdate = z.strictObject({expectedRevision:revision,...commercialFields,saleMode:vehicleLeadMode}).refine(completePricing,{path:['amountMinor']});
const context = {
  modelId:canonicalId,model:z.string(),manufacturerId:canonicalId,manufacturer:z.string(),universe,
  discipline:z.string().nullable(),generation:z.string().nullable(),assetId:canonicalId.nullable(),logoId:canonicalId.nullable(),
  modelYear:year,code:z.string(),label:z.string(),status:publication,parentPublished:z.boolean(),isDemo:z.boolean(),
  revision,updatedAt:ts,legacy:z.boolean(),
};
export const configurationEntry = z.object({
  demoParent:z.enum(['manufacturers','models']).nullable(),
  ...context,id:canonicalId,listingId:canonicalId.nullable(),colour:z.string().nullable().optional(),demoImage:demoImage.optional(),specifications:attributes,listingStatus:publication.or(z.literal("suspended")).nullable(),modelAssetId:canonicalId.nullable(),
  inheritedSpecifications:attributes,readiness:z.object({eligible:z.boolean(),blocking:z.array(z.string())}),
  specificationDefinitions:z.array(specificationDefinition),
});
export const configurationDetail=configurationEntry.extend({years:z.array(year)});
export const listingEntry = z.object({
  ...context,...commercialFields,status:publication.or(z.literal("suspended")),id:canonicalId,variantId:canonicalId,location:z.string().nullable(),availabilityAt:ts,
  quotationCount:count,activeQuotationCount:count,ready:z.boolean(),attention:z.boolean(),active:z.boolean(),
  blocking:z.array(z.string()),
});
export const configurationsSummary = z.object({total:count,models:count,published:count,listed:count,incomplete:count});
export const listingsSummary = z.object({total:count,active:count,draft:count,confirmed:count,attention:count});

export const listingLifecycle = z.strictObject({ expectedRevision:revision,status:publication.or(z.literal('suspended')) });
export const quotationRow = z.object({id:canonicalId,enquiryId:canonicalId,status:z.string(),currency:commercialCurrency,
  amountMinor:minor,validUntil:date,orderId:canonicalId.nullable()});
export const listingEnquiry = z.object({id:canonicalId,status:z.string(),createdAt:z.iso.datetime(),quotationCount:count});

export const docState=z.enum(['draft','review','published','archived']);
const docFields={
  title:label,type:documentTypes,reference:nullableLabel,description:text,language:z.string().trim().max(20),
  originalDate:date.nullable(),versionLabel:z.string().trim().max(80),provenance:z.string().trim().max(400),
  rightsReference:z.string().trim().max(250),visibility:z.enum(['public','internal']),externalUrl:https.nullable(),
};
const applicability = {
  target:z.enum(['manufacturer','model','configuration','accessory']),targetId:canonicalId,
  generationId:canonicalId.nullable(),year:year.nullable(),note:z.string().trim().max(250),
};
export const documentCreate=z.strictObject({...docFields,association:z.strictObject(applicability).optional(),supersedesId:canonicalId.optional()});
export const documentUpdate=z.strictObject({...docFields,expectedRevision:revision});
export const documentAssociation=z.strictObject({...applicability,expectedRevision:revision,removeId:canonicalId.optional()});
export const documentLifecycle=z.strictObject({expectedRevision:revision,status:docState});
export const documentUpload=z.strictObject({
  expectedRevision:revision,filename:mediaAuthorize.shape.filename,mime:mediaAuthorize.shape.mime,bytes:mediaAuthorize.shape.bytes,
});
export const documentComplete=z.strictObject({expectedRevision:revision});
export const documentFilters=pageQuery.extend({
  q:q.optional(),type:documentTypes.optional(),status:docState.optional(),visibility:z.enum(['public','internal']).optional(),
  manufacturerId:canonicalId.optional(),modelId:canonicalId.optional(),variantId:canonicalId.optional(),universe:universe.optional(),
  sort:z.enum(['title','updated','type']).optional(),view:z.enum(['library','associations','evidence','versions']).optional(),
});
export const documentRow=z.object({
  ...docFields,id:canonicalId,revision,status:docState,updatedAt:ts,createdAt:z.iso.datetime(),filename:z.string().nullable(),
  sourceAvailable:z.boolean(),hasStoredFile:z.boolean(),associationCount:count,evidenceCount:count,versionCount:count,supersedesId:canonicalId.nullable(),supersededAt:ts,
  applicabilityLabel:z.string().nullable(),sealed:z.boolean(),
});
export const documentSummary=z.object({total:count,published:count,draft:count,evidence:count,manuals:count});
export const documentAssociationRow=z.object({...applicability,id:canonicalId,label:z.string()});
export const oemState=z.enum(['draft','review','verified','conflict','rejected','archived','legacy']);
export const oemSource=z.enum(['catalogue','fiche','bulletin','installation','distributor','inspection','other']);
const oemFields={
  variantId:canonicalId,productVariantId:canonicalId,title:label,reference:label,evidence:label,
  sourceType:oemSource,locator:z.string().trim().max(250),documentId:canonicalId.nullable(),
  verdict:z.enum(['compatible','incompatible','unknown']),conditions:z.string().trim().max(1000),supersedesId:canonicalId.nullable(),
};
export const oemCreate=z.strictObject(oemFields);
export const oemUpdate=z.strictObject({...oemFields,expectedRevision:revision});
export const oemLifecycle=z.strictObject({expectedRevision:revision,status:z.union([oemState.exclude(['legacy']),z.enum(['publish','withdraw'])]),reason:z.string().trim().min(1).max(400)});
export const oemFilters=pageQuery.extend({
  q:q.optional(),status:oemState.optional(),universe:universe.optional(),manufacturerId:canonicalId.optional(),
  modelId:canonicalId.optional(),variantId:canonicalId.optional(),productId:canonicalId.optional(),year:z.string().regex(/^\d{4}$/).optional(),
  view:z.enum(['registry','references','review','verified']).optional(),
  verdict:z.enum(['compatible','incompatible','unknown']).optional(),
});
export const oemRow=z.object({
  id:canonicalId,revision,publicSince:ts,status:oemState,title:z.string(),reference:z.string().nullable(),evidence:z.string(),
  productId:canonicalId,productVariantId:canonicalId,product:z.string(),category:z.string(),sku:z.string(),assetId:canonicalId.nullable(),
  variantId:canonicalId,variant:z.string(),modelId:canonicalId,model:z.string(),manufacturerId:canonicalId,manufacturer:z.string(),
  universe,modelYear:year,generation:z.string().nullable(),verdict:oemFields.verdict.nullable(),sourceType:oemSource.nullable(),
  locator:z.string().nullable(),documentId:canonicalId.nullable(),conditions:z.string().nullable(),reason:z.string().nullable(),
  reviewedAt:ts,reviewer:z.string().nullable(),supersedesId:canonicalId.nullable(),engineVerdict:z.string().nullable(),
  amountMinor:z.string().nullable(),currency:z.string().nullable(),availableQuantity:z.number().int().nullable(),
});
export const oemSummary=z.object({total:count,verified:count,review:count,models:count,fitment:count});
export const referenceImport=z.strictObject({source:label,csv:z.string().min(1).max(80000)});
export const referenceImportApply=z.strictObject({reviewed:z.literal(true)});
export const referenceImportRow=z.object({line:count,valid:z.boolean(),message:z.string().nullable(),data:z.record(z.string(),z.unknown())});
export const referenceImportBatch=z.object({
  id:canonicalId,source:z.string(),recordedAt:z.iso.datetime(),appliedAt:ts,items:z.array(referenceImportRow),applied:count.nullable(),
});
