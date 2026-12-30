import { newsDecision, newsPage } from '../modules/suppliers/news';
import { preparationRequest, preparationResponse } from '../modules/identity/website-preparations';
import * as editorial from '../modules/adventure/editorial.contract';
import * as tips from '../modules/adventure/daily-tips.contract';
import * as adventure from '../modules/adventure/contracts';
import * as discovery from '../modules/adventure/discovery.contract';
import * as service from '../modules/workshop/public-service-contract';
import * as technicalTeam from '../modules/workshop/team-contract';
import * as serviceHistory from '../modules/workshop/history-contract';
import * as workshopParts from '../modules/workshop/parts-contract';
import * as jobs from '../modules/workshop/jobs-contract';
import * as planning from '../modules/workshop/planning-contract';
import * as showroom from '../modules/vehicles/showroom-contract';
import {
  catalogueBulk, catalogueBulkExecute, catalogueBulkRun, catalogueChangedIdentity, catalogueExport, catalogueFiles,
  catalogueIdentity, catalogueJob, catalogueMetrics, cataloguePage, cataloguePreferenceResult, cataloguePreferenceWrite,
  catalogueQuery, catalogueRecord, catalogueTradeItem, smartBillCatalogueStatus, smartBillVerification, smartBillVerify, supplierMapping,
} from '../modules/catalogue/catalogue-operations-contract';
import { publicationInput } from '../modules/catalogue/product-publication';
import { colourUpdate } from '../modules/catalogue/colour-components';
import { attributeChoice } from '../modules/catalogue/specification-attributes';
import { card, workspace, workspacePatch } from '../modules/catalogue/presentation';
import { uploadRequest, uploadComplete } from '../modules/catalogue/product-storage';
import { z } from 'zod';
import {
  campaignEdit, campaignReport, campaignResult, campaignState, campaignWrite, cartInput, cartResult, codeCreated,
  codeStatus, codeSummary, codeWrite, partnerResult, partnerWrite, policyEdit, policyResult, policyWrite, promotionAuditEvent, simulationInput,
} from '../modules/promotions/contracts';
import { variantDimension } from '../modules/catalogue/variant-combinations';
import { status, statusUpdate, submission } from '../modules/requests/contracts';

import { locationBody, updateLocationBody } from '../modules/organisation/organisation.module';

import { customerBody } from '../modules/customers/customers.module';
import { manufacturerInput, vehicleInput, variantInput } from '../modules/vehicles/vehicles.module';
import { categoryInput, productBrandInput, productFilters, productInput, productUpdate, variantCreation, variantOptionsInput } from '../modules/catalogue/catalogue.module';

import { assignment, salesIntake } from '../modules/sales/sales.module';
import { confirmation, workshopIntake } from '../modules/workshop/workshop.module';

import {
  exchangeQuoteRow, exchangeQuoteWrite, integrationStatus, inventorySettings, inventorySettingsUpdate,
  showroomReferenceCreate, showroomReferenceRow, showroomReferenceState,
} from '../modules/staff-operations/references-and-config';
import { comparisonRun, stockSnapshot } from '../modules/staff-operations/smartbill-comparison';
import { assignDelegatedRole, createDelegatedRole, delegatedPolicy, editDelegatedRole, roleResult } from '../modules/staff-operations/delegated-roles';
import { estimateCreate, estimateRow, estimateUpdate } from '../modules/staff-operations/estimates';
import { orderRow, recordOrder, recordReturn, returnRow, salesSummary, updateOrder, updateReturn } from '../modules/staff-operations/sales-register';
import { commercialOffer, offerCreate, offerUpdate } from '../modules/staff-operations/offers';
import { newWorkshopOrder, workshopOrderUpdate, workshopOrderRow, workshopTeamUpdate, teamMember } from '../modules/staff-operations/workshop-orders';
import { staffAuditRow, staffDirectoryEntry, staffNotification, staffRole, staffTask, taskCreate, taskPatch, updateStaffProfile } from '../modules/staff-operations/staff-operations.module';
import { editListing, vehicleListing, workshopCalendarEntry, workshopCounts } from '../modules/staff-operations/operational-registers';
import { appliedSupplierOffer, applyImport, importPlan, resolveImport } from '../modules/suppliers/import-application';
import { costInput, marginView, taxInput } from '../modules/pricing/variant-margin';
import { reserveStock, settleStock, stockReservation } from '../modules/inventory/reservations';
import { csvInput, supplierInput } from '../modules/suppliers/suppliers.module';
import { priceInput, rateInput, ruleInput } from '../modules/pricing/pricing.module';
import { brandUpdate, supplierUpdate, supplierProfile } from '../modules/catalogue/directory-profiles';
import { convertBrandInput, convertCategoryInput, renameInput } from '../modules/catalogue/rename-directory-entry';
import { stockAdjustment } from '../modules/inventory/inventory.module';

import { compatibilityInput } from '../modules/compatibility/compatibility.module';
import * as fitment from '../modules/compatibility/vehicle-fitment-contract';
import { compatibilityMode, compatibilityRuleInput, compatibilitySettingsInput, compatibilityVerdict } from '../modules/compatibility/product-compatibility';
import { emailLoginAccepted, emailLoginInput, emailVerifiedSession, emailVerifyInput } from '../modules/identity/email-login-contract';

import { savedLists, savedListChanges } from '../modules/identity/website-lists-contract';
import * as websiteIdentity from '../modules/identity/website-account-contract';

const schema = (model: z.ZodType) => {
  const { $schema: dialect, ...body } = z.toJSONSchema(model, { io: 'input' });
  void dialect;
  return body;
};
const response = (value: unknown, description: string) => ({
  description, content: { 'application/json': { schema: value } },
});
const body = (value: unknown) => ({ required: true, content: { 'application/json': { schema: value } } });
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: 'object', properties, required,
});
const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const string = { type: 'string' };
const timestamp = { ...string, format: 'date-time' };
const date = { ...string, format: 'date' };
const uuid = { ...string, format: 'uuid' };
const bearer = [{ staffBearer: [] }];
const session = [{ staffSession: [] }];
const km0Bridge = [{ km0Bridge: [] }];
const id = { name: 'id', in: 'path', required: true, schema: uuid };
const error = response(ref('Error'), 'Request rejected');
const requestType = { type: 'string', enum: ['appointment', 'vehicle-enquiry'] };
const query = (name: string, value: Record<string, unknown>, required?: boolean) => ({ name, in: 'query', schema: value, required });
const statuses = schema(status);
const version = { type: 'integer', minimum: 1 };
const history = object({
  fromStatus: { anyOf: [statuses, { type: 'null' }] }, toStatus: statuses, changedAt: timestamp,
  changedBy: { type: ['string', 'null'] }, note: string,
}, ['fromStatus', 'toStatus', 'changedAt', 'changedBy']);
const ready = { tags: ['Health'], responses: { 200: response(ref('Health'), 'Ready'), 503: error } };

type RequestSchema = { oneOf?: Record<string, unknown>[]; anyOf?: Record<string, unknown>[] };
const submissionSchema = schema(submission);
const requestSchemas = submissionSchema as RequestSchema;
const variants = requestSchemas.oneOf ?? requestSchemas.anyOf ?? [];
// Read responses extend the submission with fields generated by the server.
const responseSubmission = {
  anyOf: variants.map(({ additionalProperties, ...variant }) => {
    void additionalProperties;
    return variant;
  }),
};

const nullableDate = { ...timestamp, type: ['string', 'null'] };
const boolean = { type: 'boolean' };
const nullableInteger = { type: ['integer', 'null'] };
const nullableString = { type: ['string', 'null'] };
const pageParams = [query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 25 }),
  query('offset', { type: 'integer', minimum: 0, maximum: 2147483647, default: 0 })];
const pageOf = (item: string) => object({ items: { type: 'array', items: ref(item) },
  limit: { type: 'integer' }, offset: { type: 'integer' }, hasMore: { type: 'boolean' } });
const list = (operationId: string, item: string, permission?: string) => ({
  operationId, parameters: pageParams, ...(permission && { security: session, description: 'Requires ' + permission + '.' }),
  responses: { 200: response(pageOf(item), 'Page of results'), 400: error, ...(permission && { 401: error, 403: error }) },
});
const searchParams = [...pageParams, query('q', { type: 'string', maxLength: 120 })];
const searchable = (operation: string, item: string, grants: string) => ({
  ...list(operation, item, grants), parameters: searchParams,
});
const detail = (operationId: string, item: string, permission?: string) => ({
  operationId, parameters: [id], ...(permission && { security: session, description: 'Requires ' + permission + '.' }),
  responses: { 200: response(ref(item), 'Resource'), 400: error, 404: error, ...(permission && { 401: error, 403: error }) },
});
const mutation = (operationId: string, item: string, permission: string, input?: z.ZodType, withId = false) => ({
  operationId, security: session, description: 'Requires ' + permission + '.',
  ...(withId && { parameters: [id] }), ...(input && { requestBody: body(schema(input)) }),
  responses: { 201: response(ref(item), 'Mutation result'), 400: error, 401: error, 403: error, 404: error, 409: error },
});
const showroomWrite = (operation: string, grant: string, input: z.ZodType, target = true, patch = true) => {
  const contract = mutation(operation, 'ShowroomRevision', grant, input, target);
  return patch ? { ...contract, responses: { 200: response(ref('ShowroomRevision'), 'Updated resource'),
    400: error, 401: error, 403: error, 404: error, 409: error } } : contract;
};
const fitmentRead = 'vehicles.read, products.read and compatibility.review';
const fitmentWrite = fitmentRead + ' and vehicles.manage';
const fitmentPath = [id,{...id,name:'association'}];
const fitmentPatch = (operation: string, input: z.ZodType) => ({
  ...mutation(operation,'VehicleFitmentRevision',fitmentWrite,input),parameters:fitmentPath,
  responses:{200:response(ref('VehicleFitmentRevision'),'Revision'),400:error,401:error,403:error,404:error,409:error},
});
const showroomBase = [...searchParams,query('universe',schema(showroom.universe)),query('status',schema(showroom.publication)),
  query('listings',{enum:['yes','no']})];
const scopeParam=query('scope',schema(showroom.showroomScope));
const manufacturerSearch = [...showroomBase,query('relationship',schema(showroom.relationStatus)),query('models',{enum:['yes','no']}),
  scopeParam,query('country',{type:'string',maxLength:120}),query('sort',schema(showroom.manufacturerSort))];
const modelSearch = [...showroomBase,query('manufacturerId',uuid),query('discipline',string),query('generation',string),query('year',string),
  scopeParam,query('sort',{enum:['name','manufacturer','updated','year']})];
const configurationSearch = [...modelSearch,query('modelId',uuid)];
const listingSearch = [...configurationSearch.filter(item=>item.name!=='status'),query('status',{enum:['draft','published','archived','suspended']}),
  query('variantId',uuid),query('saleMode',schema(showroom.addModelListing.shape.saleMode)),query('locationId',uuid),
  query('availability',{enum:['available','on_order','reserved','unavailable','unknown']}),query('currency',{enum:['RON','EUR']}),
  query('attention',{enum:['yes','no']})];
const showroomList = (operation: string, item: string, summary: string, permission: string, parameters: Array<ReturnType<typeof query> & {required?: boolean}> = showroomBase) => ({
  ...list(operation,item,permission),parameters,responses:{
    200:response({allOf:[pageOf(item),object({total:{type:'integer'},summary:ref(summary)})]},'Filtered catalogue and authoritative summary'),
    400:error,401:error,403:error,
  },
});
const showroomScopedList = (operation: string, item: string, permission: string) => ({
  ...list(operation,item,permission),parameters:[id,...pageParams],
});
const assetParameters=[id,{ ...id,name:'assetId' }];
const assetsRead = (operation: string, permission: string) => ({
  ...showroomScopedList(operation,'ShowroomAsset',permission),parameters:[id,...pageParams,query('kind',schema(showroom.assetKind))],
  responses:{200:response({allOf:[pageOf('ShowroomAsset'),object({storageConfigured:boolean})]},'Assets'),400:error,401:error,403:error},
});
const showroomBinary=(operationId: string,staff: boolean) => ({
  operationId,parameters:[id,...(staff?[query('download',{enum:['1']})]:[])],...(staff&&{security:session}),
  responses:{200:{description:'Image or PDF',content:{'application/octet-stream':{schema:{type:'string',format:'binary'}}}},401:error,403:error,404:error},
});
const promotionWrite = (operationId: string, grant: string, input: z.ZodType, output: string, options: {
  patch?: boolean; target?: boolean; description?: string; codeTarget?: boolean;
} = {}) => ({
  ...mutation(operationId, output, grant, input, options.patch || options.target),
  tags: ['Promotions'], description: 'Requires ' + grant + '. ' + (options.description ?? ''),
  ...(options.codeTarget && { parameters: [id, { ...id, name: 'codeId' }] }),
  ...(options.patch && { responses: { 200: response(ref(output), 'Updated resource'), 400: error, 401: error, 403: error,
    404: error, 409: error } }),
});
const promotionRead = (operation: ReturnType<typeof list> | ReturnType<typeof detail>, parameters?: unknown[]) => ({
  ...operation, tags: ['Promotions'], ...(parameters && { parameters }),
});
const renameEntry = (operation: string, grant: string, input: z.ZodType = renameInput) => ({
  ...mutation(operation, 'Identifier', grant, input, true),
  responses: { 200: response(ref('Identifier'), 'Updated entry'), 400: error, 401: error, 403: error, 409: error },
});
const catalogueParameters = [...pageParams, ...Object.entries(schema(catalogueQuery).properties ?? {})
  .filter(([name]) => !['limit', 'offset'].includes(name))
  .map(([name, value]) => query(name, value as Record<string, unknown>))];
const catalogueRead = (operationId: string, model: z.ZodType, parameters?: typeof catalogueParameters) => ({
  operationId, tags: ['Catalogue operations'], security: session, ...(parameters ? { parameters } : {}),
  responses: { 200: response(schema(model), 'Catalogue data'), 400: error, 401: error, 403: error, 404: error },
});
const catalogueWrite = (operationId: string, input: z.ZodType, result: z.ZodType, patch = false) => ({
  operationId, tags: ['Catalogue operations'], security: session, requestBody: body(schema(input)),
  ...(patch ? { parameters: [id] } : {}),
  responses: { [patch ? 200 : 201]: response(schema(result), 'Validated operation'),
    400: error, 401: error, 403: error, 404: error, 409: error },
});
const fitmentReviewFields = { id: uuid, verdict: schema(compatibilityVerdict), evidence: string,
  conditions: nullableString, reviewedAt: timestamp, reviewer: string };
const fitmentRule = object({ ...fitmentReviewFields, manufacturerId: uuid, manufacturer: string, model: string,
  universe: string, vehicleVariantId: uuid, vehicleVariant: string, code: string, year: { type: 'integer' },
  productVariantId: { ...uuid, type: ['string','null'] }, sku: nullableString, archived:boolean, exception:boolean,
  associationId:{...uuid,type:["string","null"]},modelId:uuid,verification:schema(fitment.verification),demo:boolean });
const fitmentPage = object({ ...pageOf('ProductCompatibilityRule').properties,
  mode: { anyOf: [schema(compatibilityMode), { type:'null' }] }, conditions: nullableString, source: nullableString, version,
  total: { type: 'integer' }, hasArchived:boolean, summary: object(Object.fromEntries(
    ['rules','compatible','unknown','incompatible'].map(key => [key, { type: 'integer' }])),
  ), manufacturers: { type:'array', items:object({ id:uuid, name:string }) },
  years: { type:'array', items:{ type:'integer' } } });
const vehicle = object({ id: uuid, slug: string, model: string, universe: string, manufacturerId: uuid, publishedAt: nullableDate, isDemo: boolean });
const product = object({ id: uuid, slug: string, name: string, categoryId: uuid, categoryName: string, description: nullableString, publishedAt: nullableDate, version,
  isDemo: boolean, brandId: nullableString, sku: nullableString, demoPriceMinor: nullableString,
  demoCurrency: nullableString, demoStockQuantity: nullableInteger });
const attrs = { type: 'object', additionalProperties: { type: ['boolean', 'string', 'number'] } };

const intake = (operationId: string, input: z.ZodType) => ({
  operationId,
  parameters: [{ name: 'Idempotency-Key', in: 'header', schema: { type: 'string', pattern: '^[A-Za-z0-9._:-]{1,128}$' } }],
  requestBody: body(schema(input)),
  responses: { 201: response(ref('Receipt'), 'Intake receipt'), 400: error, 409: error },
});
const workflowPage = (operationId: string, permission: string) => ({
  ...list(operationId, 'Request', permission),
  parameters: [...pageParams, query('status', statuses)],
});

const locationId = { ...id, name: 'locationId' };
const manufacturerSlug = { ...id, name: 'slug', schema: string };

const adventureTag = ['Adventure Hub'];
const adventurePath = (name: string, model: z.ZodType = z.uuid()) => ({ name, in: 'path', required: true, schema: schema(model) });
const adventureParams = (model: z.ZodObject, required:readonly string[] = []) => Object.entries(schema(model).properties ?? {}).map(([name,value]) =>
  query(name, ['limit','offset','minDistance','maxDistance','minDuration','maxDuration','page','pageSize'].includes(name) ? { type: 'integer' }
    : (typeof value === 'object' ? value : {}), required.includes(name) || undefined));
const adventureGet = (operationId: string, result: z.ZodType, params: unknown[] = [], permission?: string) => ({
  operationId, tags: adventureTag, parameters: params,
  ...(permission && { security: session, description: 'Requires ' + permission + '.' }),
  responses: { 200:response(schema(result),'Adventure Hub result'), 400:error,404:error,...(permission && {401:error,403:error}) },
});
const adventureWrite = (operationId: string, method: 'post' | 'patch', input: z.ZodType | undefined, params: unknown[], permission?: string) => ({
  operationId, tags: adventureTag, parameters: params,
  ...(input && { requestBody: body(schema(input)) }),
  ...(permission && { security: session, description: 'Requires ' + permission + '.' }),
  responses: { [method === 'patch' ? 200 : 201]: response(schema(permission ? adventure.recordId : adventure.receipt),'Saved'),
    400:error,401:error,403:error,404:error,409:error,429:error },
});
const recordPath = [id];
const kindPath = adventurePath('kind',adventure.kind);
const readAdventure = 'adventure.read';
const manageAdventure = 'adventure.manage';
const publishAdventure = 'adventure.publish';
const readAdventureEnquiries = 'adventure.enquiries';
const adventurePublicPage = adventure.results(adventure.publicContentRow);
const adventureMedia = (operationId: string, staff: boolean) => ({
  operationId,tags:adventureTag,parameters:recordPath,...(staff && { security:session }),
  responses: { 200:{ description:'Media bytes',content:{ 'application/octet-stream':{ schema:{ type:'string',format:'binary' } } } },404:error },
});

export const openapi = {
  openapi: '3.1.0',
  info: { title: 'EST BIKE API', version: '1.0.0' },
  tags: [{
    name: 'Promotions',
    description: 'Quotes use canonical variant prices and approved policies. Checkout must recalculate and obtain confirmation if the calculation changes. The trusted NestJS checkout provider alone can reserve usage and then confirm it for an order or release it after failure, cancellation or expiry. Confirmed allocations are retained for returns.',
  }],
  paths: {
    '/v1/public/adventure/daily-tips': {get:adventureGet('listPublishedDailyTips',tips.publicPage,adventureParams(tips.publicQuery))},
    '/v1/staff/adventure/daily-tips': {
      get:adventureGet('listDailyTips',tips.staffPage,adventureParams(tips.staffQuery),readAdventure),
      post:adventureWrite('createDailyTip','post',tips.fields,[],manageAdventure),
    },
    '/v1/staff/adventure/daily-tips/{id}': {
      get:adventureGet('getDailyTip',tips.staffTip,recordPath,readAdventure),
      patch:adventureWrite('editDailyTip','patch',tips.edit,recordPath,manageAdventure),
    },
    '/v1/staff/adventure/daily-tips/{id}/schedule': {
      patch:adventureWrite('scheduleDailyTip','patch',tips.schedule,recordPath,publishAdventure),
    },
    '/v1/staff/adventure/daily-tips/{id}/lifecycle': {
      patch:adventureWrite('advanceDailyTip','patch',tips.lifecycle,recordPath,
        publishAdventure+' for publish and withdraw, '+manageAdventure+' for submit, return and revise'),
    },
    '/v1/staff/adventure/editorial/registry': {get:adventureGet('listEditorialRegistry',editorial.staffPage,adventureParams(editorial.query),readAdventure)},
    '/v1/staff/adventure/editorial/contract': {get:adventureGet('getEditorialContract',editorial.requirements,[],readAdventure)},
    '/v1/staff/adventure/editorial/references': {get:adventureGet('listEditorialReferences',adventure.results(editorial.refOption),adventureParams(editorial.refQuery),readAdventure)},
    '/v1/staff/adventure/editorial/articles': {post:adventureWrite('createEditorialArticle','post',editorial.create,[],manageAdventure)},
    '/v1/staff/adventure/editorial/import': {post:{
      ...adventureWrite('importEditorialArticle','post',editorial.manifest,[query('dryRun',{enum:['true','false']})],manageAdventure),
      responses:{201:response(schema(editorial.importResult),'Import result'),400:error,401:error,403:error,409:error},
    }},
    '/v1/staff/adventure/editorial/articles/{id}': {
      get:adventureGet('getEditorialArticle',editorial.staffDetail,recordPath,readAdventure),
      patch:adventureWrite('editEditorialArticle','patch',editorial.edit,recordPath,manageAdventure),
    },
    '/v1/staff/adventure/editorial/articles/{id}/preview': {get:adventureGet('previewEditorialArticle',editorial.detail,
      [...recordPath,query('revision',{type:'integer',minimum:1})],readAdventure)},
    '/v1/staff/adventure/editorial/articles/{id}/lifecycle': {
      patch:adventureWrite('advanceEditorialArticle','patch',editorial.lifecycle,recordPath,manageAdventure+' or '+publishAdventure+' depending on action'),
    },
    '/v1/staff/adventure/editorial/articles/{id}/media': {
      post:adventureWrite('addEditorialMedia','post',adventure.mediaInput,recordPath,manageAdventure),
    },
    '/v1/staff/adventure/editorial/articles/{id}/media/{asset}': {
      patch:adventureWrite('updateEditorialMedia','patch',adventure.mediaUpdate,[id,adventurePath('asset')],publishAdventure),
    },
    '/v1/public/adventure/articles': {get:adventureGet('listEditorialArticles',editorial.publicPage,adventureParams(editorial.query))},
    '/v1/public/adventure/articles/redirects/{slug}': {get:adventureGet('resolveEditorialRedirect',editorial.redirectResult,[manufacturerSlug])},
    '/v1/public/adventure/articles/{slug}': {get:adventureGet('getPublishedEditorialArticle',editorial.detail,[manufacturerSlug])},
    '/v1/staff/adventure/content/{kind}': { get:adventureGet('listAdventureRecords',adventure.results(adventure.contentRow),[kindPath,...adventureParams(adventure.contentQuery)],readAdventure) },
    '/v1/staff/adventure/records': { post:adventureWrite('createAdventureRecord','post',adventure.contentInput,[],manageAdventure) },
    '/v1/staff/adventure/records/{id}': { get:adventureGet('getAdventureRecord',adventure.staffContentDetail,recordPath,readAdventure), patch:adventureWrite('updateAdventureRecord','patch',adventure.contentInput,recordPath,manageAdventure) },
    '/v1/staff/adventure/collections': { get:adventureGet('listAdventureCollections',adventure.results(adventure.collectionRow),adventureParams(adventure.collectionQuery),readAdventure) },
    '/v1/staff/adventure/experiences/{id}/preview': { get:adventureGet('previewAdventureExperience',adventure.publicContentDetail,recordPath,readAdventure) },
    '/v1/staff/adventure/disciplines': { get:adventureGet('adventureDisciplines',adventure.disciplineChoices,[],readAdventure) },
    '/v1/staff/adventure/records/{id}/recommendations/{recommendation}': { patch:adventureWrite('changeAdventureRecommendation','patch',adventure.recommendationChange,[id,adventurePath('recommendation')],manageAdventure) },
    '/v1/staff/adventure/destinations/{id}/preview': { get:adventureGet('previewAdventureDestination',adventure.publicContentDetail,recordPath,readAdventure) },
    '/v1/staff/adventure/records/{id}/publication': { patch:adventureWrite('publishAdventureRecord','patch',adventure.lifecycleInput,recordPath,publishAdventure) },
    '/v1/staff/adventure/records/{id}/media': { post:adventureWrite('addAdventureMedia','post',adventure.recordMediaInput,recordPath,manageAdventure) },
    '/v1/staff/adventure/records/{id}/media/{asset}': { patch:adventureWrite('updateAdventureMedia','patch',adventure.recordMediaUpdate,[id,adventurePath('asset')],publishAdventure) },
    '/v1/staff/adventure/routes/{id}/verifications/{verification}/withdrawal': { patch:adventureWrite('withdrawAdventureVerification','patch',adventure.withdrawVerification,[id,adventurePath('verification')],publishAdventure) },
    '/v1/staff/adventure/records/{id}/recommendations': { post:adventureWrite('addAdventureRecommendation','post',adventure.recommendationInput,recordPath,manageAdventure) },
    '/v1/staff/adventure/routes/{id}/versions': { post:adventureWrite('uploadAdventureGpx','post',adventure.gpxInput,recordPath,manageAdventure) },
    '/v1/staff/adventure/routes/{id}/versions/{version}/approval': { post:adventureWrite('approveAdventureGpx','post',undefined,[id,adventurePath('version')],publishAdventure) },
    '/v1/staff/adventure/routes/{id}/access-authority': { patch:adventureWrite('saveAdventureAccessAuthority','patch',adventure.accessAuthorityInput,recordPath,publishAdventure) },
    '/v1/staff/adventure/routes/{id}/verifications': { post:adventureWrite('verifyAdventureAccess','post',adventure.verificationInput,recordPath,publishAdventure) },
    '/v1/staff/adventure/routes/{id}/restrictions': { post:adventureWrite('restrictAdventureAccess','post',adventure.restrictionInput,recordPath,publishAdventure) },
    '/v1/staff/adventure/media/{id}': { get:adventureMedia('getAdventureStaffMedia',true) },
    '/v1/staff/adventure/dashboard': { get:adventureGet('getAdventureDashboard',adventure.dashboardRow,[query('universe',schema(adventure.contentQuery.shape.universe.unwrap()))],readAdventure) },
    '/v1/staff/adventure/discovery/{universe}': {
      get:adventureGet('getAdventureDiscoveryConfiguration',discovery.discoveryConfiguration,[adventurePath('universe',showroom.universe)],readAdventure),
      patch:{ ...adventureWrite('updateAdventureDiscoveryConfiguration','patch',discovery.updateDiscovery,
        [adventurePath('universe',showroom.universe)],publishAdventure),
      responses:{200:response(schema(discovery.discoveryConfiguration.pick({universe:true})),'Saved'),400:error,401:error,403:error,404:error,409:error} },
    },
    '/v1/staff/adventure/review': { get:adventureGet('listAdventureReview',adventure.reviewPage,adventureParams(adventure.reviewQuery),readAdventure) },
    '/v1/staff/adventure/organisers': { get:adventureGet('listAdventureOrganisers',adventure.results(adventure.organiserRow),adventureParams(adventure.organiserQuery),readAdventure),post:adventureWrite('createAdventureOrganiser','post',adventure.organiserInput,[],manageAdventure) },
    '/v1/staff/adventure/organisers/{id}': { get:adventureGet('getAdventureOrganiser',adventure.organiserDetail,recordPath,readAdventure),patch:adventureWrite('updateAdventureOrganiser','patch',adventure.organiserInput,recordPath,publishAdventure) },
    '/v1/staff/adventure/sessions': { get:adventureGet('listAdventureSessions',adventure.results(adventure.sessionRow),adventureParams(adventure.sessionQuery),readAdventure),post:adventureWrite('createAdventureSession','post',adventure.sessionInput,[],manageAdventure) },
    '/v1/staff/adventure/sessions/{id}': { get:adventureGet('getAdventureSession',adventure.sessionDetail,recordPath,readAdventure),patch:adventureWrite('updateAdventureSession','patch',adventure.sessionInput,recordPath,manageAdventure) },
    '/v1/staff/adventure/enquiries': { get:adventureGet('listAdventureEnquiries',adventure.results(adventure.enquiryRow),adventureParams(adventure.enquiryQuery),readAdventureEnquiries) },
    '/v1/staff/adventure/enquiries/{id}': { get:adventureGet('getAdventureEnquiry',adventure.enquiryDetail,recordPath,readAdventureEnquiries),patch:adventureWrite('updateAdventureEnquiry','patch',adventure.enquiryUpdate,recordPath,readAdventureEnquiries) },
    '/v1/staff/adventure/enquiries/{id}/participation': { post:adventureWrite('changeAdventureParticipation','post',adventure.participationInput,recordPath,readAdventureEnquiries) },
    '/v1/staff/adventure/enquiries/{id}/attendance': { post:adventureWrite('recordAdventureAttendance','post',adventure.attendanceInput,recordPath,readAdventureEnquiries) },
    '/v1/public/adventure/content': { get:adventureGet('getPublicAdventureLanding',z.object({destinations:adventurePublicPage,routes:adventurePublicPage,experiences:adventurePublicPage}),adventureParams(adventure.publicQuery)) },
    '/v1/public/adventure/browse': { get:adventureGet('browsePublicAdventure',adventurePublicPage,adventureParams(adventure.browseQuery)) },
    '/v1/public/adventure/discovery': { get:adventureGet('getAdventureDiscovery',discovery.discoveryPage,adventureParams(discovery.discoveryQuery,['universe'])) },
    '/v1/public/adventure/destinations': { get:adventureGet('listAdventureDestinations',discovery.destinationDiscoveryPage,adventureParams(discovery.destinationDiscoveryQuery)) },
    '/v1/public/adventure/content/{kind}': { get:adventureGet('listPublicAdventure',adventurePublicPage,[adventurePath('kind',adventure.publicKind),...adventureParams(adventure.publicQuery)]) },
    '/v1/public/adventure/content/{kind}/{slug}': { get:adventureGet('getPublicAdventure',adventure.publicContentDetail,
      [adventurePath('kind',adventure.publicKind),manufacturerSlug,...adventureParams(adventure.publicDetailQuery)]) },
    '/v1/public/adventure/events': { get:adventureGet('listRideTogetherEvents',adventure.results(adventure.publicEvent),adventureParams(adventure.eventQuery)) },
    '/v1/public/adventure/events/{slug}': { get:adventureGet('getRideTogetherExperience',adventure.publicContentDetailBase,[manufacturerSlug]) },
    '/v1/public/adventure/sessions': { get:adventureGet('listPublicAdventureSessions',adventure.results(adventure.publicSession),adventureParams(adventure.publicSessionQuery)) },
    '/v1/public/adventure/media/{id}': { get:adventureMedia('getPublicAdventureMedia',false) },
    '/v1/public/adventure/enquiries': { post:adventureWrite('submitAdventureEnquiry','post',adventure.enquiryInput,[{name:'Idempotency-Key',in:'header',required:true,schema:uuid}]) },
    '/v1/public/adventure/destinations/{slug}/subscriptions': {
      post: { ...adventureWrite('subscribeAdventureDestination','post',adventure.destinationSubscriptionInput,[manufacturerSlug]),
        responses: {201:response(schema(adventure.destinationSubscriptionReceipt),'Received'),400:error,403:error,404:error,429:error,503:error} },
    },
    '/v1/public/cart/calculate': {
      post: { operationId: 'calculatePublicCart', tags: ['Promotions'],
        description: 'Calculate current merchandise prices and validate one optional code. Omit code to remove it. Guest only. No cart or redemption is persisted. Shipping, payment and tax totals require the future checkout integration.',
        requestBody: body(schema(cartInput)), responses: { 200: response(ref('PromotionCart'), 'Current merchandise calculation'),
          400: error, 429: error } },
    },
    '/v1/staff/promotions/campaigns': {
      get: promotionRead(list('listPromotionCampaigns', 'PromotionCampaign', 'promotions.read'),
        [...pageParams, query('status', { type: 'string', enum: ['draft', 'scheduled', 'active', 'paused', 'archived'] })]),
      post: promotionWrite('createPromotionCampaign', 'promotions.manage', campaignWrite, 'PromotionCampaign'),
    },
    '/v1/staff/promotions/campaigns/{id}': {
      get: promotionRead(detail('getPromotionCampaign', 'PromotionCampaign', 'promotions.read')),
      patch: promotionWrite('editPromotionCampaign', 'promotions.manage', campaignEdit, 'PromotionCampaign', { patch: true }),
    },
    '/v1/staff/promotions/campaigns/{id}/state': {
      patch: promotionWrite('changePromotionState', 'promotions.approve for activation/scheduling, promotions.pause for pause, or promotions.archive for archive',
        campaignState, 'PromotionCampaign', { patch: true, description: 'Activation requires a commercial approval reference.' }),
    },
    '/v1/staff/promotions/campaigns/{id}/codes': {
      get: promotionRead(list('listPromotionCodes', 'PromotionCode', 'promotions.codes'), [id, ...pageParams]),
      post: promotionWrite('createPromotionCode', 'promotions.codes', codeWrite, 'PromotionCodeCreated',
        { target: true, description: 'The full value is returned at creation only. Customer and partner assignment require customers.read and promotions.partners respectively.' }),
    },
    '/v1/staff/promotions/campaigns/{id}/codes/{codeId}': {
      patch: promotionWrite('togglePromotionCode', 'promotions.codes', codeStatus, 'PromotionCode', { patch: true, codeTarget: true }),
    },
    '/v1/staff/promotions/policies': {
      get: promotionRead(list('listPromotionPolicies', 'PromotionPolicy', 'promotions.policies')),
      post: promotionWrite('createPromotionPolicy', 'promotions.policies and promotions.margin', policyWrite, 'PromotionPolicy'),
    },
    '/v1/staff/promotions/policies/{id}': {
      patch: promotionWrite('editPromotionPolicy', 'promotions.policies and promotions.margin', policyEdit, 'PromotionPolicy', { patch: true }),
    },
    '/v1/staff/promotions/partners': {
      get: promotionRead(list('listPromotionPartners', 'PromotionPartner', 'promotions.partners')),
      post: promotionWrite('createPromotionPartner', 'promotions.partners', partnerWrite, 'PromotionPartner'),
    },
    '/v1/staff/promotions/campaigns/{id}/history': {
      get: promotionRead(list('listPromotionCampaignHistory', 'PromotionAuditEvent', 'promotions.audit'), [id, ...pageParams]),
    },
    '/v1/staff/promotions/campaigns/{id}/report': {
      get: promotionRead(detail('getPromotionCampaignReport', 'PromotionReport', 'promotions.analytics')),
    },
    '/v1/staff/promotions/partners/{id}/report': {
      get: promotionRead(detail('getPromotionPartnerReport', 'PromotionReport', 'promotions.analytics and promotions.partners')),
    },
    '/v1/staff/promotions/simulate': {
      post: { operationId: 'simulatePromotion', tags: ['Promotions'], security: session,
        description: 'Requires promotions.simulate and customers.read when specifying a test customer. Read-only evaluation of current rules and limits.',
        requestBody: body(schema(simulationInput)), responses: { 200: response(ref('PromotionCart'), 'Simulation'), 400: error, 401: error, 403: error, 404: error } },
    },
    '/v1/public/website/pages': {
      get: { ...list('websitePages', 'WebsitePage'), description: 'Development route inventory.' },
    },
    '/v1/public/website/page': {
      get: { operationId: 'websitePage', description: 'Development content and facet results for a site path. Uses existing website query names.',
        parameters: [{ ...query('path', string), required: true }, ...[
          'q','univers','categorie','brand','disponibilitate','marime','culoare','tip','material','stil','compatibilitate',
          'pret-min','pret-max','evaluare','reduceri','sort','afisare','pagina','marca','segment','stoc','locatie','an','moneda',
          'pretMin','pretMax','sortare','vedere','definitie','varianta','potrivire','oem','sezon','previzualizare',
          'cilindree','putere','transmisie','tipMotor','cadru','roti','marimeCadru','suspensie','asistenta','baterie','tractiune','locuri',
        ].map(name => query(name, string))],
        responses: { 200: response(ref('WebsitePageContent'), 'Page data and optional filtered listing'), 400: error, 404: error },
      },
    },

    ...Object.fromEntries(['public', 'staff'].flatMap(audience => {
      const path = '/v1/' + audience + '/demo-content';
      const access = audience === 'staff' ? 'catalogue.bootstrap.read' : undefined;
      const collection = { ...id, name: 'collection', schema: string };
      const key = { ...id, name: 'key', schema: string };
      return [
        [path, { get: { operationId: audience + 'DemoCollections',
          description: 'Development only.' + (access ? ' Requires ' + access + '.' : ''),
          ...(access && { security: session }),
          responses: { 200: response(object({ items: { type: 'array', items: ref('DemoCollection') } }), 'Demo collections'),
            404: error, ...(access && { 401: error, 403: error }) } } }],
        [path + '/{collection}', { get: {
          ...list(audience + 'DemoCollection', 'DemoRecord', access),
          description: 'Development only.' + (access ? ' Requires ' + access + '.' : ''),
          parameters: [collection, ...pageParams],
          responses: { ...list(audience + 'DemoCollection', 'DemoRecord', access).responses, 404: error },
        } }],
        [path + '/{collection}/{key}', { get: {
          ...detail(audience + 'DemoRecord', 'DemoRecord', access),
          description: 'Development only. URL-encode the source key.' + (access ? ' Requires ' + access + '.' : ''),
          parameters: [collection, key],
        } }],
      ];
    })),

    '/v1/public/compatibility': {
      get: { operationId: 'checkCompatibility', parameters: [
        { ...query('vehicleVariantId', uuid), required: true }, { ...query('productVariantId', uuid), required: true },
      ], responses: { 200: response(object({ verdict: schema(compatibilityVerdict) }), 'Reviewed status or unknown'), 400: error } },
    },
    '/v1/staff/compatibility': {
      get: searchable('compatibilityReviews', 'CompatibilityRow', 'compatibility.review'),
      post: mutation('recordCompatibility', 'Identifier', 'compatibility.review', compatibilityInput),
    },
    '/v1/staff/products/{id}/compatibility': {
      get: { ...detail('productCompatibility', 'ProductCompatibilityPage', 'compatibility.review'),
        parameters: [id,...searchParams, query('manufacturer',uuid), query('verdict',schema(compatibilityVerdict)),query('needsReview',{enum:['true']}),
          query('scope',{ type:'string',enum:['product','sku'] }), query('archived',{type:'string',enum:['true','false']}),query('year',{type:'integer',minimum:1900,maximum:2200})] },
      patch: { ...mutation('configureProductCompatibility','ProductRevision','products.manage and compatibility.review',compatibilitySettingsInput,true),
        responses: { 200:response(ref('ProductRevision'),'Product configuration saved'),400:error,401:error,403:error,404:error,409:error } },
    },
    '/v1/staff/products/{id}/compatibility/rules': {
      post: { ...mutation('reviseProductCompatibility', 'Identifier', 'compatibility.review', compatibilityRuleInput, true),
        description: 'Records an audited revision for one canonical model year and product scope. SKU rules override product rules for the same vehicle.' },
    },
    '/v1/staff/products/{id}/compatibility/history': {
      get: { ...list('productCompatibilityHistory','ProductCompatibilityRevision','compatibility.review'),
        parameters: [id,...pageParams,{ ...query('vehicleVariantId',uuid),required:true },query('productVariantId',uuid)] },
    },
    '/v1/staff/product-brands/{id}/logo': { get: detail('brandLogo', 'BrandLogo', 'products.read') },
    '/v1/staff/product-attributes': { get: { ...searchable('usedProductAttributes', 'UsedAttribute', 'products.read'),
      parameters: [...searchParams, query('categoryId', uuid)] } },
    '/v1/staff/categories/{id}/convert-demo': { patch: renameEntry('convertDemoCategory', 'products.read and products.manage', convertCategoryInput) },
    '/v1/staff/product-brands/{id}/convert-demo': { patch: renameEntry('convertDemoBrand', 'products.read and products.manage', convertBrandInput) },
    '/v1/staff/categories/{id}': { patch: renameEntry('renameCategory', 'products.manage') },
    '/v1/staff/product-brands/{id}': { patch: renameEntry('renameProductBrand', 'products.manage', brandUpdate) },
    '/v1/staff/supplier-news': { get: {
      operationId:'supplierNews',security:session,description:'Requires suppliers.manage, imports.read and pricing.cost.read.',
      parameters:[...searchParams,query('supplier',string),query('kind',string),query('state',string),query('period',string)],
      responses:{200:response(schema(newsPage),'Supplier news'),400:error,401:error,403:error},
    }},
    '/v1/staff/supplier-news/{id}/decision': {post:mutation('decideSupplierNews','Identifier','configured owner and imports.review, suppliers.manage, imports.read, pricing.cost.read',newsDecision,true)},
    '/v1/staff/suppliers/{id}': { patch: renameEntry('renameSupplier', 'suppliers.manage', supplierUpdate) },
    '/v1/staff/suppliers': {
      get: searchable('supplierDirectory', 'SupplierDirectoryRow', 'suppliers.manage'), post: mutation('addSupplier', 'SupplierSource', 'suppliers.manage', supplierInput) },
    '/v1/staff/supplier-sources/{id}/imports': {
      post: mutation('stageSupplierCsv', 'ImportBatch', 'imports.create', csvInput, true),
    },
    '/v1/staff/supplier-sources': { get: searchable('supplierSources', 'CatalogueOption', 'imports.create') },
    '/v1/staff/imports': { get: { ...searchable('importDirectory', 'ImportListRow', 'imports.read and pricing.cost.read'),
      parameters: [...searchParams, query('supplierId', uuid), query('sourceId', uuid)] } },
    '/v1/staff/catalogue-options/skus': { get: searchable('skuOptions', 'CatalogueOption', 'inventory.adjust or pricing.read or compatibility.review') },
    '/v1/staff/catalogue-options/vehicle-variants': { get: searchable('vehicleOptions', 'CatalogueOption', 'compatibility.review') },
    '/v1/staff/pricing/variants': { get: searchable('skuPrices', 'SkuPriceRow', 'pricing.read') },
    '/v1/staff/imports/{id}/rows': {
      get: { ...list('importRows', 'ImportRow', 'imports.read and pricing.cost.read'), parameters: [id, ...pageParams] },
    },
    '/v1/staff/suppliers/{id}/offers': { get: { ...searchable('listAppliedSupplierOffers','AppliedSupplierOffer','suppliers.manage, imports.read and pricing.cost.read'),
      parameters: [id,...searchParams] } },
    '/v1/staff/imports/{id}/application': {
      get: detail('readImportApplication','ImportApplication','imports.read and pricing.cost.read'),
      patch: renameEntry('resolveImportRow','imports.review, imports.read, pricing.cost.read and suppliers.manage',resolveImport),
      post: mutation('applySupplierImport','Identifier','imports.review, imports.read, pricing.cost.read and suppliers.manage',applyImport,true),
    },
    '/v1/staff/pricing/variants/{id}/commercial-basis': {
      get: { ...detail('readVariantMargin','VariantMargin','pricing.read and pricing.cost.read'),
        parameters: [id,{ ...query('currency',{ enum: ['RON','EUR'] }),required: true }] },
    },
    '/v1/staff/pricing/variants/{id}/costs': {
      post: mutation('recordAcquisitionCost','Identifier','pricing.read, pricing.cost.read and pricing.manage',costInput,true),
    },
    '/v1/staff/pricing/variants/{id}/tax': {
      post: mutation('recordVariantTax','Identifier','pricing.read, pricing.cost.read and pricing.manage',taxInput,true),
    },
    '/v1/staff/inventory/{locationId}/reservations': {
      get: { ...list('listStockReservations','StockReservation','inventory.read and warehouse access'),
        parameters: [locationId,...pageParams,query('status',{ enum: ['held','expired','released','consumed'] }),query('workshopOrderId',uuid)] },
      post: { ...mutation('reservePhysicalStock','Identifier','inventory.adjust and warehouse access',reserveStock),parameters: [locationId] },
    },
    '/v1/staff/inventory/{locationId}/reservations/{id}': {
      patch: { ...renameEntry('settleStockReservation','inventory.adjust and warehouse access',settleStock),parameters: [locationId,id] },
    },
    '/v1/staff/imports/{id}/review': {
      post: mutation('reviewImport', 'ImportReview', 'imports.review', undefined, true),
    },
    '/v1/staff/pricing/exchange-rates': {
      get: { ...searchable('exchangeRates', 'ExchangeRateRow', 'pricing.manage'),
        parameters: [...searchParams, query('source', { type: 'string', maxLength: 120 })] },
      post: mutation('recordExchangeRate', 'Identifier', 'pricing.manage', rateInput) },
    '/v1/staff/pricing/rules': {
      get: searchable('pricingRules', 'PricingRuleRow', 'pricing.read'), post: mutation('recordPricingRule', 'Identifier', 'pricing.manage', ruleInput) },
    '/v1/staff/pricing/variants/{id}/history': {
      get: { ...list('priceHistory', 'RecordedPrice', 'pricing.read'),
        parameters: [id, ...pageParams, query('currency', { enum: ['EUR', 'RON'] })] },
      post: mutation('recordSkuPrice', 'Identifier', 'pricing.manage', priceInput, true),
    },
    '/v1/staff/inventory/{locationId}/stock': {
      get: { ...list('warehouseStock', 'StockRecord', 'inventory.read and warehouse access'), parameters: [locationId, ...searchParams] },
    },
    '/v1/staff/inventory/{locationId}/movements': {
      get: { ...list('stockMovements', 'MovementRow', 'inventory.read and warehouse access'), parameters: [locationId, ...searchParams, query('variantId', uuid), query('movementId', uuid)] },
      post: { ...mutation('adjustWarehouseStock', 'StockMovement', 'inventory.adjust and warehouse access', stockAdjustment),
        parameters: [locationId] },
    },
    '/v1/public/sales/enquiries': { post: intake('submitSalesEnquiry', salesIntake) },
    '/v1/public/workshop/service-requests': {
      post: { operationId: 'submitPublicServiceRequest', tags: ['Workshop'], security: [{}, { websiteSession: [] }],
        parameters: [{ in: 'header', name: 'Idempotency-Key', required: true, schema: uuid }],
        description: 'Register a service request without reserving workshop capacity.',
        requestBody: { required: true, content: { 'multipart/form-data': {
          schema: object({ payload: { type: 'string', description: 'JSON serialized PublicServiceInput' },
            attachments: { type: 'array', maxItems: service.maxAttachments, items: { type: 'string', format: 'binary' } } }, ['payload']),
        } } },
        responses: { 201: response(schema(service.publicServiceReceipt), 'Persisted service request'),
          400: error, 401: error, 403: error, 409: error, 413: error, 429: error, 503: error } },
    },
    '/v1/public/workshop/service-requests/locations': {
      get: { operationId: 'publicServiceLocations', tags: ['Workshop'],
        responses: { 200: response({ type: 'array', items: schema(service.publicServiceLocation) }, 'Active workshops') } },
    },
    '/v1/public/workshop/service-requests/catalogue': {
      get: { operationId: 'publicServiceCatalogue', tags: ['Workshop'],
        parameters: [{ ...query('universe', schema(service.universe)), required: true }],
        responses: { 200: response({ type: 'array', items: schema(service.publicServiceVariant) }, 'Published configurations'), 400: error } },
    },
    '/v1/public/workshop/appointment-requests': { post: {
      ...intake('submitWorkshopRequest', workshopIntake), deprecated: true,
      description: 'Legacy local intake. Use /v1/public/workshop/service-requests in production.',
      responses: { ...intake('submitWorkshopRequest', workshopIntake).responses, 410: error },
    } },
    '/v1/staff/sales/enquiries': { get: {...workflowPage('listSalesEnquiries', 'sales.enquiries.read'),parameters:[...pageParams,query('status',statuses),query('assignedTo',uuid)]} },
    '/v1/staff/sales/enquiries/assignees': {get:{...searchable('salesEnquiryAssignees','CatalogueOption','sales.enquiries.read, and sales.enquiries.assign when scoped to an enquiry'),
      parameters:[...searchParams,query('requestId',uuid)]}},
    '/v1/staff/sales/enquiries/{id}': { get: detail('salesEnquiry', 'SalesDetail', 'sales.enquiries.read') },
    '/v1/staff/sales/enquiries/{id}/assignment': {
      post: mutation('assignSalesEnquiry', 'RequestDetail', 'sales.enquiries.assign', assignment, true),
    },
    '/v1/staff/workshop/appointments': {
      get: workflowPage('listWorkshopAppointments', 'workshop.appointments.read and locations.all'),
    },
    '/v1/staff/workshop/appointments/{id}': {
      get: detail('workshopAppointment', 'RequestDetail', 'workshop.appointments.read and locations.all'),
    },
    '/v1/staff/workshop/appointments/{id}/confirm': {
      post: mutation('confirmWorkshopAppointment', 'RequestDetail', 'workshop.appointments.manage and locations.all', confirmation, true),
    },
    '/v1/staff/dashboard': {
      get: { operationId: 'staffDashboard', security: session,
        description: 'Requires reports.read, locations.all, sales.enquiries.read and workshop.appointments.read. A workshop location filter omits sales totals.',
        parameters: [query('from', { ...date, description: 'Inclusive UTC date of submission' }),
          query('until', { ...date, description: 'Exclusive UTC date of submission' }), query('locationId', uuid)],
        responses: { 200: response(object({ newEnquiries: { type: 'integer' }, pendingAppointments: { type: 'integer' } },
          ['pendingAppointments']), 'Counts derived from operational requests'), 400: error, 401: error, 403: error, 404: error } },
    },
    '/v1/staff/showroom-manager/options/{kind}': {
      get: {
        ...list('showroomOptions','ShowroomOption'),
        security:session,
        description:'Requires manufacturers.read for manufacturers, vehicles.read otherwise. Selected references remain visible outside the search and scope if accessible in the environment.',
        parameters:[{name:'kind',in:'path',required:true,schema:schema(showroom.showroomOptionKind)},...searchParams,
          scopeParam,query('usage',schema(showroom.showroomOptionUsage)),query('selectedId',uuid)],
        responses:{200:response({allOf:[pageOf('ShowroomOption'),object({selected:{anyOf:[ref('ShowroomOption'),{type:'null'}]}})]},
          'Options, eligibility reason, and resolved selection'),400:error,401:error,403:error},
      },
    },
    '/v1/staff/showroom-manager/manufacturers': {
      get:showroomList('showroomManufacturers','ShowroomManufacturerRow','ShowroomManufacturerSummary','manufacturers.read',manufacturerSearch),
      post:showroomWrite('showroomCreateManufacturer','manufacturers.manage',showroom.manufacturerCreate,false,false),
    },
    '/v1/staff/showroom-manager/manufacturers/{id}': {
      get:detail('showroomGetManufacturer','ShowroomManufacturerDetail','manufacturers.read'),
      patch:{...showroomWrite('showroomUpdateManufacturer','manufacturers.manage',showroom.manufacturerIdentity),
        description:'Demo manufacturers can update basic identity in development with their original slug and universe associations.'},
    },
    '/v1/staff/showroom-manager/manufacturers/{id}/convert-demo': { patch:showroomWrite('showroomConvertManufacturer','manufacturers.manage',showroom.showroomConversion) },
    '/v1/staff/showroom-manager/manufacturers/{id}/lifecycle': { patch:showroomWrite('showroomStateManufacturer','manufacturers.manage',showroom.showroomLifecycle) },
    '/v1/staff/showroom-manager/manufacturers/{id}/audit': { get:showroomScopedList('showroomAuditManufacturer','ShowroomAudit','staff.audit.read') },
    '/v1/staff/showroom-manager/manufacturers/{id}/assets': {
      get:assetsRead('showroomAssetsManufacturer','manufacturers.read'),
      post:{...mutation('showroomAssetStartManufacturer','ShowroomAssetPresign','manufacturers.manage',showroom.mediaAuthorize,true),
        description:'Demo manufacturers accept logo uploads in development.'},
    },
    '/v1/staff/showroom-manager/manufacturers/{id}/assets/complete': { post:showroomWrite('showroomAssetCompleteManufacturer','manufacturers.manage',showroom.mediaComplete,true,false) },
    '/v1/staff/showroom-manager/manufacturers/{id}/assets/{assetId}': {
      patch:{...showroomWrite('showroomAssetChangeManufacturer','manufacturers.manage',showroom.mediaChange),parameters:assetParameters},
    },
    '/v1/staff/showroom-manager/manufacturers/{id}/seo': { patch:showroomWrite('showroomSeoManufacturer','manufacturers.manage',showroom.showroomSeo) },
    '/v1/staff/showroom-manager/models': {
      get:showroomList('showroomModels','ShowroomModelRow','ShowroomModelSummary','vehicles.read',[...modelSearch,query('excludeDiscipline',string),query('vehicleType',{type:'string',enum:['atv','ssv','utv']})]),
      post:showroomWrite('showroomCreateModel','vehicles.manage',showroom.modelCreate,false,false),
    },
    '/v1/staff/showroom-manager/models/{id}': {
      get:detail('showroomGetModel','ShowroomModelDetail','vehicles.read'),
      patch:showroomWrite('showroomUpdateModel','vehicles.manage',showroom.modelIdentity),
    },
    '/v1/staff/showroom-manager/models/{id}/convert-demo': { patch:showroomWrite('showroomConvertModel','vehicles.manage',showroom.showroomConversion) },
    '/v1/staff/showroom-manager/models/{id}/lifecycle': { patch:showroomWrite('showroomStateModel','vehicles.manage',showroom.showroomLifecycle) },
    '/v1/staff/showroom-manager/models/{id}/audit': { get:showroomScopedList('showroomAuditModel','ShowroomAudit','staff.audit.read') },
    '/v1/staff/showroom-manager/models/{id}/assets': {
      get:assetsRead('showroomAssetsModel','vehicles.read'),
      post:mutation('showroomAssetStartModel','ShowroomAssetPresign','vehicles.manage',showroom.mediaAuthorize,true),
    },
    '/v1/staff/showroom-manager/models/{id}/assets/complete': { post:showroomWrite('showroomAssetCompleteModel','vehicles.manage',showroom.mediaComplete,true,false) },
    '/v1/staff/showroom-manager/models/{id}/assets/{assetId}': {
      patch:{...showroomWrite('showroomAssetChangeModel','vehicles.manage',showroom.mediaChange),parameters:assetParameters},
    },
    '/v1/staff/showroom-manager/models/{id}/seo': { patch:showroomWrite('showroomSeoModel','vehicles.manage',showroom.showroomSeo) },
    '/v1/staff/showroom-manager/configurations': {
      get:showroomList('showroomConfigurations','ShowroomConfigurationRow','ShowroomConfigurationsSummary','vehicles.read',configurationSearch),
      post:{...showroomWrite('showroomCreateConfiguration','vehicles.manage',showroom.configurationCreate,false,false),
        description:'Requires vehicles.manage. Demo models accept draft configurations in development. The new record inherits the demo scope.'},
    },
    '/v1/staff/showroom-manager/configurations/{id}': {
      get:detail('showroomGetConfiguration','ShowroomConfigurationDetail','vehicles.read'),
      patch:{...showroomWrite('showroomUpdateConfiguration','vehicles.manage',showroom.vehicleConfiguration),
        description:'Requires vehicles.manage and the current revision. Demo configuration content is editable in development.'},
    },
    '/v1/staff/showroom-manager/configurations/{id}/convert-demo': { patch:showroomWrite('showroomConvertConfiguration','vehicles.manage',showroom.showroomConversion) },
    '/v1/staff/showroom-manager/configurations/{id}/lifecycle': { patch:showroomWrite('showroomStateConfiguration','vehicles.manage',showroom.showroomLifecycle) },
    '/v1/staff/showroom-manager/configurations/{id}/audit': { get:showroomScopedList('showroomAuditConfiguration','ShowroomAudit','staff.audit.read') },
    '/v1/staff/showroom-manager/configurations/{id}/assets': {
      get:assetsRead('showroomAssetsConfiguration','vehicles.read'),
      post:mutation('showroomAssetStartConfiguration','ShowroomAssetPresign','vehicles.manage',showroom.mediaAuthorize,true),
    },
    '/v1/staff/showroom-manager/configurations/{id}/assets/complete': { post:showroomWrite('showroomAssetCompleteConfiguration','vehicles.manage',showroom.mediaComplete,true,false) },
    '/v1/staff/showroom-manager/configurations/{id}/assets/{assetId}': {
      patch:{...showroomWrite('showroomAssetChangeConfiguration','vehicles.manage',showroom.mediaChange),parameters:assetParameters},
    },
    '/v1/staff/showroom-manager/listings': {
      get:showroomList('showroomListings','ShowroomListingRow','ShowroomListingsSummary','vehicles.read',listingSearch),
      post:showroomWrite('showroomCreateListing','vehicles.manage',showroom.listingCreate,false,false),
    },
    '/v1/staff/showroom-manager/listings/{id}': {
      get:detail('showroomGetListing','ShowroomListingDetail','vehicles.read'),
      patch:showroomWrite('showroomUpdateListing','vehicles.manage',showroom.listingUpdate),
    },
    '/v1/staff/showroom-manager/listings/{id}/lifecycle': { patch:showroomWrite('showroomStateListing','vehicles.manage',showroom.listingLifecycle) },
    '/v1/staff/showroom-manager/listings/{id}/audit': { get:showroomScopedList('showroomAuditListing','ShowroomAudit','staff.audit.read') },
    '/v1/staff/showroom-manager/manufacturers/{id}/relationship': { patch:showroomWrite('showroomRelationship','manufacturers.manage',showroom.relationshipInput) },
    '/v1/staff/showroom-manager/manufacturers/{id}/locations': { patch:showroomWrite('showroomLocations','manufacturers.manage',showroom.dealershipLocation) },
    '/v1/staff/showroom-manager/models/{id}/specifications': { patch:showroomWrite('showroomSpecifications','vehicles.manage',showroom.modelSpecifications) },
    '/v1/staff/showroom-manager/models/{id}/editorial': { patch:showroomWrite('showroomEditorial','vehicles.manage',showroom.modelEditorial) },
    '/v1/staff/showroom-manager/models/{id}/generations': { post:showroomWrite('showroomGeneration','vehicles.manage',showroom.modelGeneration,true,false) },
    '/v1/staff/showroom-manager/models/{id}/years': { post:showroomWrite('showroomYear','vehicles.manage',showroom.modelYear,true,false) },
    '/v1/staff/showroom-manager/models/{id}/fitment': {
      get: {...detail('vehicleFitment','VehicleFitmentDirectory',fitmentRead),
        parameters:[id,...searchParams,query('demo',{enum:['true','false']}),query('configurationId',uuid),query('categoryId',uuid),query('verdict',schema(fitment.fitmentVerdict)),
          query('verification',schema(fitment.verification)),query('view',{enum:['oem','aftermarket','consumable','review']})]},
      post: mutation('createVehicleFitment','VehicleFitmentRevision',fitmentWrite,fitment.fitmentInput,true),
    },
    '/v1/staff/showroom-manager/models/{id}/fitment/options': {
      get: {...list('vehicleFitmentOptions','VehicleFitmentOption',fitmentRead),
        parameters:[id,...searchParams,query('productId',uuid),query('variants',{enum:['true']})]},
    },
    '/v1/staff/showroom-manager/models/{id}/fitment/{association}': {
      get: {...detail('vehicleFitmentDetail','VehicleFitmentRecord',fitmentRead),parameters:fitmentPath},
      patch: fitmentPatch('updateVehicleFitment',fitment.fitmentRevision),
    },
    '/v1/staff/showroom-manager/models/{id}/fitment/{association}/review': {
      patch: fitmentPatch('reviewVehicleFitment',fitment.fitmentReview),
    },
    '/v1/public/vehicles/{id}/accessories': {
      get: {...list('publicVehicleAccessories','PublicVehicleAccessory'),
        parameters:[id,{name:'configurationId',in:'query',required:true,schema:uuid},query('origin',schema(fitment.origin)),...pageParams]},
    },
    '/v1/staff/showroom-manager/models/{id}/compatibility': { get:showroomScopedList('showroomCompatibility','ShowroomCompatibility','compatibility.review') },
    '/v1/staff/showroom-manager/listings/{id}/quotations': { get:showroomScopedList('showroomQuotations','ShowroomQuotation','sales.enquiries.read') },
    '/v1/staff/showroom-manager/listings/{id}/enquiries': { get:showroomScopedList('showroomListingEnquiries','ShowroomListingEnquiry','sales.enquiries.read and vehicles.read') },
    '/v1/staff/showroom-documents': {
      get:showroomList('showroomDocuments','ShowroomDocument','ShowroomDocumentSummary','vehicles.read',[
        ...searchParams,query('type',schema(showroom.documentTypes)),query('status',schema(showroom.docState)),
        query('visibility',{enum:['public','internal']}),query('manufacturerId',uuid),query('modelId',uuid),query('variantId',uuid),
        query('universe',schema(showroom.universe)),query('sort',{enum:['title','updated','type']}),
        query('view',{enum:['library','associations','evidence','versions']}),
      ]),
      post:showroomWrite('showroomDocumentCreate','vehicles.manage',showroom.documentCreate,false,false),
    },
    '/v1/staff/showroom-documents/{id}': {
      get:detail('showroomDocumentDetail','ShowroomDocument','vehicles.read'),
      patch:showroomWrite('showroomDocumentUpdate','vehicles.manage',showroom.documentUpdate),
    },
    '/v1/staff/showroom-documents/{id}/associations': {
      get:showroomScopedList('showroomDocumentAssociations','ShowroomDocumentAssociation','vehicles.read'),
      patch:showroomWrite('showroomDocumentAssociate','vehicles.manage',showroom.documentAssociation),
    },
    '/v1/staff/showroom-documents/{id}/versions': {
      get:showroomScopedList('showroomDocumentVersions','ShowroomDocument','vehicles.read'),
    },
    '/v1/staff/showroom-documents/{id}/audit': {
      get:showroomScopedList('showroomDocumentAudit','ShowroomAudit','staff.audit.read'),
    },
    '/v1/staff/showroom-documents/{id}/lifecycle': { patch:showroomWrite('showroomDocumentLifecycle','vehicles.manage',showroom.documentLifecycle) },
    '/v1/staff/showroom-documents/{id}/upload': { post:mutation('showroomDocumentUpload','ShowroomAssetPresign','vehicles.manage',showroom.documentUpload,true) },
    '/v1/staff/showroom-documents/{id}/upload/complete': { post:showroomWrite('showroomDocumentComplete','vehicles.manage',showroom.mediaComplete,true,false) },
    '/v1/staff/showroom-oem': {
      get:showroomList('showroomOem','ShowroomOem','ShowroomOemSummary','vehicles.read and products.read',[
        ...searchParams,query('status',schema(showroom.oemState)),query('universe',schema(showroom.universe)),
        query('manufacturerId',uuid),query('modelId',uuid),query('variantId',uuid),query('productId',uuid),query('year',string),
        query('view',{enum:['registry','references','review','verified']}),query('verdict',{enum:['compatible','incompatible','unknown']}),
      ]),
      post:showroomWrite('showroomOemCreate','vehicles.manage and products.manage',showroom.oemCreate,false,false),
    },
    '/v1/staff/showroom-oem/{id}': {
      get:detail('showroomOemDetail','ShowroomOem','vehicles.read and products.read'),
      patch:showroomWrite('showroomOemUpdate','vehicles.manage and products.manage',showroom.oemUpdate),
    },
    '/v1/staff/showroom-oem/{id}/lifecycle': { patch:showroomWrite('showroomOemLifecycle','vehicles.manage and products.manage',showroom.oemLifecycle) },
    '/v1/staff/showroom-oem/{id}/audit': { get:showroomScopedList('showroomOemAudit','ShowroomAudit','staff.audit.read') },
    '/v1/staff/showroom-imports/{kind}': {
      get:{...list('showroomImports','ShowroomImportBatch','vehicles.manage'),parameters:[
        {name:'kind',in:'path',required:true,schema:{enum:['oem','documents']}},...pageParams]},
      post:{...showroomWrite('showroomImportStage','vehicles.manage',showroom.referenceImport,false,false),
        parameters:[{name:'kind',in:'path',required:true,schema:{enum:['oem','documents']}}]},
    },
    '/v1/staff/showroom-imports/{kind}/{id}': {
      get:{...detail('showroomImportDetail','ShowroomImportBatch','vehicles.manage and products.manage for OEM'),
        parameters:[{name:'kind',in:'path',required:true,schema:{enum:['oem','documents']}},id]},
    },
    '/v1/staff/showroom-imports/{kind}/{id}/apply': {
      post:{...showroomWrite('showroomImportApply','vehicles.manage',showroom.referenceImportApply,true,false),
        parameters:[{name:'kind',in:'path',required:true,schema:{enum:['oem','documents']}},id]},
    },
    '/v1/staff/showroom-assets/demo-image': { get:{
      operationId:'showroomDemoImage',security:session,
      description:'Requires vehicles.read or manufacturers.read and an enabled demonstration catalogue.',
      parameters:[{name:'path',in:'query',required:true,schema:schema(showroom.demoImage)}],
      responses:{200:{description:'Demonstration image',content:{'application/octet-stream':{schema:{type:'string',format:'binary'}}}},
        400:error,401:error,403:error,404:error,503:error},
    } },
    '/v1/staff/showroom-assets/{id}': { get:showroomBinary('showroomStaffAsset',true) },
    '/v1/public/showroom-assets/{id}': { get:showroomBinary('showroomPublicAsset',false) },
    '/v1/public/manufacturers/{slug}': {
      get: { ...detail('publicManufacturer', 'Manufacturer'), parameters: [manufacturerSlug] },
    },
    '/v1/public/manufacturers/{slug}/vehicles': {
      get: { ...list('publicManufacturerVehicles', 'Vehicle'), parameters: [manufacturerSlug, ...pageParams] },
    },
    '/v1/public/manufacturers': { get: list('publicManufacturers', 'Manufacturer') },
    '/v1/public/vehicles': { get: list('publicVehicles', 'Vehicle') },
    '/v1/public/vehicles/{id}': { get: detail('publicVehicle', 'VehicleDetail') },
    '/v1/public/categories': { get: list('publicCategories', 'ProductCategory') },
    '/v1/public/products': { get: list('publicProducts', 'Product') },
    '/v1/public/products/{id}': { get: detail('publicProduct', 'ProductDetail') },
    '/v1/staff/customers': {
      get: list('staffCustomers', 'Customer', 'customers.read'),
      post: mutation('addCustomer', 'Customer', 'customers.manage', customerBody),
    },
    '/v1/staff/customers/{id}': { get: detail('staffCustomer', 'Customer', 'customers.read') },
    '/v1/staff/manufacturers': {
      get: list('staffManufacturers', 'Manufacturer', 'manufacturers.read'),
      post: mutation('addManufacturer', 'Identifier', 'manufacturers.manage', manufacturerInput),
    },
    '/v1/staff/manufacturers/{id}/publish': {
      post: mutation('publishManufacturer', 'Publication', 'manufacturers.manage', undefined, true),
    },
    '/v1/staff/vehicles': {
      get: list('staffVehicles', 'Vehicle', 'vehicles.read'),
      post: mutation('addVehicle', 'Identifier', 'vehicles.manage', vehicleInput),
    },
    '/v1/staff/vehicles/{id}': { get: detail('staffVehicle', 'VehicleDetail', 'vehicles.read') },
    '/v1/staff/vehicles/{id}/variants': {
      post: mutation('addVehicleVariant', 'VariantIdentifier', 'vehicles.manage', variantInput, true),
    },
    '/v1/staff/vehicles/{id}/publish': {
      post: mutation('publishVehicle', 'Publication', 'vehicles.publish', undefined, true),
    },
    '/v1/staff/catalogue/products': { get: catalogueRead('catalogueProducts', cataloguePage(catalogueRecord), catalogueParameters) },
    '/v1/staff/catalogue/variants': { get: catalogueRead('catalogueVariants', cataloguePage(catalogueTradeItem), catalogueParameters) },
    '/v1/staff/catalogue/smartbill': { get: catalogueRead('catalogueSmartBillStatus', smartBillCatalogueStatus) },
    '/v1/staff/catalogue/smartbill/variants/{id}/verify': {
      post: { ...catalogueWrite('verifyCatalogueSmartBill', smartBillVerify, smartBillVerification), parameters: [id] },
    },
    '/v1/staff/catalogue/summary': { get: catalogueRead('catalogueSummary', catalogueMetrics) },
    '/v1/staff/catalogue/variants/{id}/identity': { patch: catalogueWrite('catalogueIdentity', catalogueIdentity, catalogueChangedIdentity, true) },
    '/v1/staff/catalogue/variants/{id}/suppliers': {
      post: { ...catalogueWrite('linkCatalogueSupplier', supplierMapping, catalogueChangedIdentity), parameters: [id] },
    },
    '/v1/staff/catalogue/export': { post: catalogueWrite('catalogueExport', catalogueExport, catalogueFiles) },
    '/v1/staff/catalogue/bulk-preview': { post: catalogueWrite('catalogueBulkPreview', catalogueBulk, catalogueJob) },
    '/v1/staff/catalogue/bulk': {
      get: catalogueRead('catalogueBulkHistory', cataloguePage(catalogueBulkRun).omit({ total: true }), pageParams),
      post: catalogueWrite('catalogueBulk', catalogueBulkExecute, z.object({ id: z.uuid(), count: z.number().int() })),
    },
    '/v1/staff/catalogue/views': {
      get: catalogueRead('catalogueViews', cataloguePreferenceResult),
      post: catalogueWrite('saveCatalogueViews', cataloguePreferenceWrite, cataloguePreferenceResult),
    },
    '/v1/staff/categories': {
      get: list('staffCategories', 'ProductCategory', 'products.read'),
      post: mutation('addCategory', 'Identifier', 'products.manage', categoryInput),
    },
    '/v1/staff/product-brands': {
      get: list('staffProductBrands', 'ProductBrand', 'products.read'),
      post: mutation('addProductBrand', 'Identifier', 'products.manage', productBrandInput),
    },
    '/v1/staff/products': {
      get: {
        ...list('staffProducts', 'Product', 'products.read'),
        parameters: [...pageParams, query('q', { ...schema(productFilters.shape.q.unwrap()),
          description: 'Matches product name, slug, or a SKU, including variants.' }),
          query('categoryId', uuid), query('brandId', uuid), query('status', schema(productFilters.shape.status.unwrap()))],
      },
      post: mutation('addProduct', 'Identifier', 'products.manage', productInput),
    },
    '/v1/staff/products/{id}': {
      get: detail('staffProduct', 'ProductDetail', 'products.read'),
      patch: {
        ...mutation('updateProduct', 'ProductRevision', 'products.manage', productUpdate, true),
        responses: { 200: response(ref('ProductRevision'), 'Product revision'), 400: error, 401: error, 403: error, 404: error, 409: error },
      },
    },
    '/v1/staff/products/{id}/colour-components': {
      patch: { ...mutation('updateProductColourComponents', 'ProductRevision', 'products.manage', colourUpdate, true),
        responses: { 200: response(ref('ProductRevision'), 'Updated product colours'), 400: error, 401: error, 403: error, 404: error, 409: error } },
    },
    '/v1/staff/products/{id}/attribute-choices': {
      get: {...searchable('productAttributeChoices','ProductAttributeChoice','products.read'), parameters:[id,...searchParams]},
    },
    '/v1/staff/products/{id}/workspace': {
      get: detail('productWorkspace','ProductWorkspace','products.read'),
      patch: {...renameEntry('saveProductWorkspace','products.manage',workspacePatch),responses:{200:response(ref('ProductRevision'),'Saved'),400:error,401:error,403:error,404:error,409:error}},
    },
    '/v1/staff/products/{id}/choices': {get:{...searchable('relationshipChoices','RelationshipCard','products.read'),parameters:[id,...searchParams,query('categoryId',uuid),query('brandId',uuid),query('universe',string),
      query('subcategory',{type:'string',maxLength:120}),query('publication',{type:'string',enum:['published','draft']}),
      query('availability',{type:'string',enum:['in-stock','limited','preorder','unavailable','unknown']})]}},

    '/v1/staff/products/{id}/uploads': {post:mutation('authorizeProductUpload','ProductUpload','products.manage',uploadRequest,true)},
    '/v1/staff/products/{id}/uploads/complete': {post:mutation('completeProductUpload','ProductRevision','products.manage',uploadComplete,true)},
    '/v1/staff/product-media/{id}': {get:{...detail('staffProductMedia','Identifier','products.read'),responses:{200:{description:'Verified image',content:{'image/*':{schema:{type:'string',format:'binary'}}}},401:error,403:error,404:error}}},
    '/v1/public/product-media/{id}': {get:{...detail('publicProductMedia','Identifier'),responses:{200:{description:'Published product image',content:{'image/*':{schema:{type:'string',format:'binary'}}}},404:error}}},
    '/v1/staff/products/{id}/variants': {
      post: {
        ...mutation('addSku', 'Identifier', 'products.manage', variantCreation, true),
        responses: { 201: response({anyOf:[ref('Identifier'),ref('CreatedVariants')]}, 'Created'), 400:error, 401:error, 403:error, 404:error, 409:error },
      },
    },
    '/v1/staff/products/{id}/variants/{variantId}': {
      patch: {
        ...mutation('updateVariantOptions', 'ProductRevision', 'products.manage', variantOptionsInput, true),
        parameters: [id, { ...id, name: 'variantId' }],
        responses: { 200: response(ref('ProductRevision'), 'Product revision'), 400: error, 401: error, 403: error, 404: error, 409: error },
      },
    },
    '/v1/staff/products/{id}/publish': {
      post: { ...mutation('publishProduct', 'PublishedProductRevision', 'products.publish', publicationInput, true),
        requestBody: { ...body(schema(publicationInput)), required: false } },
    },
    '/v1/staff/products/{id}/unpublish': {
      post: { ...mutation('unpublishProduct', 'ProductPublication', 'products.publish', publicationInput, true),
        requestBody: { ...body(schema(publicationInput)), required: false } },
    },
    '/v1/staff/sales/orders': {
      get: { ...searchable('listCommercialOrders','OrderRow','sales.enquiries.read'),parameters:[...searchParams,query('customerId',uuid),query('orderId',uuid)] },
      post:mutation('createCommercialOrder','Identifier','sales.enquiries.read and sales.enquiries.update',recordOrder),
    },
    '/v1/staff/sales/orders/{id}': { patch:renameEntry('changeCommercialOrder','sales.enquiries.read and sales.enquiries.update',updateOrder) },
    '/v1/staff/sales/returns': {
      get: { ...searchable('listCommercialReturns','ReturnRow','sales.enquiries.read'),parameters:[...searchParams,query('orderId',uuid)] },
      post:mutation('createCommercialReturn','Identifier','sales.enquiries.read and sales.enquiries.update',recordReturn),
    },
    '/v1/staff/sales/returns/{id}': { patch:renameEntry('changeCommercialReturn','sales.enquiries.read and sales.enquiries.update',updateReturn) },
    '/v1/staff/sales/performance': { get:{ ...list('readCommercialPerformance','SalesSummary','reports.read and sales.enquiries.read'),
      parameters:[...pageParams,{ ...query('from',date),required:true },{ ...query('to',date),required:true }] } },
    '/v1/staff/sales/offers': {
      get: { ...searchable('listCommercialOffers','CommercialOffer','sales.enquiries.read'),parameters:[...searchParams,query('enquiryId',uuid)] },
      post: mutation('createCommercialOffer','Identifier','sales.enquiries.read, sales.enquiries.update and vehicles.read',offerCreate),
    },
    '/v1/staff/sales/offers/{id}': { patch:renameEntry('updateCommercialOffer','sales.enquiries.read and sales.enquiries.update',offerUpdate) },
    '/v1/staff/workshop/estimates': {
      get: { ...list('listWorkshopEstimates','EstimateRow','workshop.appointments.read and locations.all'),
        parameters:[...pageParams,query('orderId',uuid)] },
      post: mutation('createWorkshopEstimate','Identifier','workshop.appointments.manage and locations.all',estimateCreate),
    },
    '/v1/staff/workshop/estimates/{id}': { patch:renameEntry('updateWorkshopEstimate','workshop.appointments.manage and locations.all',estimateUpdate) },
    '/v1/staff/workshop/orders': {
      get: { ...searchable('listWorkshopOrders','WorkshopOrderRow','workshop.appointments.read and locations.all'),
        parameters:[...searchParams,query('orderId',uuid),query('status',{ enum:['open','in_progress','completed','cancelled'] })] },
      post: mutation('createWorkshopOrder','Identifier','workshop.appointments.manage and locations.all',newWorkshopOrder),
    },
    '/v1/staff/workshop/orders/{id}': { patch:renameEntry('updateWorkshopOrder','workshop.appointments.manage and locations.all',workshopOrderUpdate) },
    '/v1/staff/workshop/team': {
      get: { ...list('listWorkshopTeam','TeamMember','workshop.appointments.read and locations.all'),parameters:[...pageParams,query('locationId',uuid)] },
      post:mutation('updateWorkshopTeam','Identifier','workshop.appointments.manage and locations.all',workshopTeamUpdate),
    },
    '/v1/staff/showroom/references': {
      get: { ...searchable('listShowroomReferences','ShowroomReference','vehicles.read, and products.read for OEM'),
        parameters:[...searchParams,{ ...query('type',{ enum:['oem','documents'] }),required:true }] },
      post:mutation('createShowroomReference','Identifier','vehicles.manage, and products.manage for OEM',showroomReferenceCreate),
    },
    '/v1/staff/showroom/references/{id}': { patch:renameEntry('changeShowroomReference','vehicles.manage, and products.manage for OEM',showroomReferenceState) },
    '/v1/staff/inventory-settings': {
      get: { ...detail('readInventorySettings','InventorySettings','inventory.read or staff.settings.manage'),parameters:[] },
      patch: { ...catalogueWrite('updateInventorySettings',inventorySettingsUpdate,inventorySettings,true),parameters:[] },
    },
    '/v1/staff/pricing/commercial-exchange': {
      get: { ...list('listCommercialExchange','ExchangeQuote','pricing.manage'),parameters:[...pageParams,query('side',{ enum:['buy_eur','sell_eur'] })] },
      post:mutation('recordCommercialExchange','Identifier','pricing.manage',exchangeQuoteWrite),
    },
    '/v1/staff/integrations': { get: { ...detail('readIntegrationStatus','IntegrationStatus','staff.integrations.read'),parameters:[] } },
    '/v1/staff/activity': { get: searchable('readPersonalActivity','StaffAuditRow','authenticated staff') },
    '/v1/staff/audit': { get: searchable('readGlobalAudit','StaffAuditRow','staff.audit.read') },
    '/v1/staff/tasks': {
      get: { ...searchable('listStaffTasks','StaffTask','authenticated staff'),
        parameters: [...searchParams,query('status',{ enum:['open','done','cancelled'] }),query('taskId',uuid)] },
      post: mutation('createStaffTask','Identifier','authenticated staff or staff.tasks.assign',taskCreate),
    },
    '/v1/staff/tasks/{id}': { patch: renameEntry('updateStaffTask','task creator or assigned staff',taskPatch) },
    '/v1/staff/notifications': { get: { ...list('listStaffNotifications','StaffNotification','authenticated staff'),
      parameters: [...pageParams,query('unread',{ enum:['1'] })] } },
    '/v1/staff/notifications/{id}': { patch: renameEntry('markStaffNotificationRead','notification recipient',z.strictObject({})) },
    '/v1/staff/directory': { get: searchable('listStaffDirectory','StaffDirectoryEntry','staff.directory.read') },
    '/v1/staff/directory/{id}': { patch: renameEntry('editStaffProfile','staff.directory.manage',updateStaffProfile) },
    '/v1/staff/task-assignees': { get: searchable('listTaskAssignees','CatalogueOption','staff.tasks.assign') },
    '/v1/staff/roles': {
      get: searchable('listStaffRoles','StaffRole','staff.directory.read'),
      post:mutation('createDelegatedRole','DelegatedRole','staff.directory.manage and administrator role',createDelegatedRole),
    },
    '/v1/staff/roles/{code}': { patch:{ ...catalogueWrite('editDelegatedRole',editDelegatedRole,roleResult,true),
      parameters:[{ ...id,name:'code',schema:string }] } },
    '/v1/staff/role-policy': { get: { ...detail('readDelegationPolicy','DelegationPolicy','staff.directory.manage and administrator role'),parameters:[] } },
    '/v1/staff/directory/{id}/role': { patch:renameEntry('assignDelegatedRole','staff.directory.manage and administrator role',assignDelegatedRole) },
    '/v1/staff/inventory/{locationId}/reconciliation': {
      get: { ...list('listStockComparisons','StockComparison','staff.integrations.read, inventory.read and warehouse access'),
        parameters:[locationId,...pageParams,query('runId',uuid)] },
      post: { ...mutation('compareStockSnapshot','Identifier','staff.integrations.read, inventory.read and warehouse access',stockSnapshot),
        parameters:[locationId] },
    },
    '/v1/staff/showroom/listings': { get: searchable('listShowroomListings','VehicleListing','vehicles.read') },
    '/v1/staff/showroom/listings/{id}': { patch: renameEntry('editShowroomListing','vehicles.manage',editListing) },
    '/v1/staff/workshop/parts': {
      get:showroomList('workshopParts','WorkshopPart','WorkshopPartsSummary','workshop.appointments.read and inventory.read',[
        ...searchParams,query('orderId',uuid),query('workshopId',uuid),query('shortage',{enum:['yes']})]),
      post:showroomWrite('workshopPartRequirement','workshop.appointments.manage',workshopParts.requirement,false,false),
    },
    '/v1/staff/workshop/parts/warehouse': {post:showroomWrite('workshopPartsWarehouse','inventory.adjust',workshopParts.warehouseConfig,false,false)},
    '/v1/staff/workshop/parts/{id}': {get:detail('workshopPartDetail','WorkshopPartDetail','workshop.appointments.read and inventory.read')},
    '/v1/staff/workshop/parts/{id}/holds': {
      post:showroomWrite('workshopPartHold','inventory.adjust',workshopParts.partHold,true,false),
      patch:showroomWrite('workshopPartIssue','inventory.adjust',workshopParts.partIssue),
    },
    '/v1/staff/workshop/parts/{id}/issues/{issueId}': {
      post:{...showroomWrite('workshopPartConsumeOrReturn','inventory.adjust',workshopParts.partUse,true,false),parameters:[id,{...id,name:'issueId'}]},
    },
    '/v1/staff/workshop/parts/{id}/procurement': {post:showroomWrite('workshopPartProcurement','workshop.appointments.manage',workshopParts.procurement,true,false)},
    '/v1/staff/workshop/parts/{id}/procurement/{procurementId}': {
      patch:{...showroomWrite('workshopPartProcurementState','workshop.appointments.manage',workshopParts.procurementClose),parameters:[id,{...id,name:'procurementId'}]},
    },
    '/v1/staff/workshop/service-history': {
      get:showroomList('workshopServiceHistory','WorkshopHistory','WorkshopHistorySummary','workshop.appointments.read and locations.all',[
        ...searchParams,query('locationId',uuid),query('from',date),query('to',date),query('category',string),query('subjectId',uuid),
        query('sort',{enum:['recent','oldest']}),
      ]),
      post:showroomWrite('workshopServiceHistoryExternal','staff.audit.read and workshop.appointments.manage',serviceHistory.historyManual,false,false),
    },
    '/v1/staff/workshop/service-history/{id}': {get:detail('workshopServiceRecord','WorkshopHistoryDetail','workshop.appointments.read and locations.all')},
    '/v1/staff/workshop/service-history/{id}/addenda': {
      get:showroomScopedList('workshopServiceHistoryAddenda','WorkshopHistoryAddendum','workshop.appointments.read'),
      post:showroomWrite('workshopServiceHistoryAddendum','workshop.appointments.manage',serviceHistory.historyAddendum,true,false),
    },
    '/v1/staff/workshop/jobs': {
      get:showroomList('workshopJobs','WorkshopJob','WorkshopJobSummary','workshop.appointments.read and locations.all',[
        ...searchParams,query('locationId',uuid),query('technicianId',uuid),query('stage',schema(jobs.jobStage)),
        query('universe',schema(showroom.universe)),query('attention',{enum:['yes']}),
      ]),
    },
    '/v1/staff/workshop/jobs/{id}': {
      get:detail('workshopJobDetail','WorkshopJob','workshop.appointments.read and locations.all'),
      patch:showroomWrite('workshopJobUpdate','workshop.appointments.manage',jobs.jobUpdate),
    },
    '/v1/staff/workshop/jobs/{id}/stage': {patch:showroomWrite('workshopJobStage','workshop.appointments.manage',jobs.jobMove)},
    '/v1/staff/workshop/jobs/{id}/quality': {patch:showroomWrite('workshopJobQuality','workshop.appointments.manage',jobs.jobQuality)},
    '/v1/staff/workshop/jobs/{id}/operations': {
      get:showroomScopedList('workshopJobOperations','WorkshopJobOperation','workshop.appointments.read'),
      post:showroomWrite('workshopJobOperationSave','workshop.appointments.manage',jobs.jobOperation,true,false),
    },
    '/v1/staff/workshop/jobs/{id}/time': {post:showroomWrite('workshopJobTime','workshop.appointments.manage',jobs.jobTime,true,false)},
    '/v1/staff/workshop/jobs/{id}/audit': {get:showroomScopedList('workshopJobAudit','ShowroomAudit','staff.audit.read')},
    '/v1/staff/workshop/quotations': {
      get:showroomList('workshopQuotations','WorkshopQuotation','WorkshopQuotationSummary','workshop.appointments.read and locations.all',[
        ...searchParams,query('orderId',uuid),query('locationId',uuid),query('status',{enum:['draft','issued','accepted','withdrawn','rejected']}),
        query('currency',{enum:['RON','EUR']}),query('attention',{enum:['yes']}),
      ]),
      post:showroomWrite('workshopQuotationCreate','workshop.appointments.manage',jobs.quotationNew,false,false),
    },
    '/v1/staff/workshop/quotations/{id}': {
      get:detail('workshopQuotationDetail','WorkshopQuotation','workshop.appointments.read and locations.all'),
      patch:showroomWrite('workshopQuotationEdit','workshop.appointments.manage',jobs.quotationEdit),
    },
    '/v1/staff/workshop/quotations/{id}/lines': {
      get:showroomScopedList('workshopQuotationLines','WorkshopQuotationLine','workshop.appointments.read'),
      post:showroomWrite('workshopQuotationLine','workshop.appointments.manage',jobs.quotationLine,true,false),
    },
    '/v1/staff/workshop/quotations/{id}/lines/{lineId}': {
      patch:{...showroomWrite('workshopQuotationRemoveLine','workshop.appointments.manage',jobs.quotationRemoveLine),
        parameters:[id,{...id,name:'lineId'}]},
    },
    '/v1/staff/workshop/quotations/{id}/history': {get:showroomScopedList('workshopQuotationHistory','WorkshopQuotation','workshop.appointments.read')},
    '/v1/staff/workshop/quotations/{id}/lifecycle': {patch:showroomWrite('workshopQuotationLifecycle','workshop.appointments.manage',jobs.quotationState)},
    '/v1/staff/workshop/intake': {
      get:showroomList('workshopIntake','ServiceIntakeRow','ServiceIntakeSummary','workshop.appointments.read and locations.all',[
        ...searchParams,query('locationId',uuid),query('technicianId',uuid),query('state',schema(planning.intakeStates)),
        query('source',schema(planning.serviceChannels)),query('priority',schema(planning.intakePriority)),
        query('universe',schema(showroom.universe)),query('from',date),query('to',date),query('sort',{enum:['recent','oldest','follow_up']}),
      ]),
      post:showroomWrite('workshopManualIntake','workshop.appointments.manage and customers.read',planning.manualIntake,false,false),
    },
    '/v1/staff/workshop/intake/{id}': {
      get:detail('workshopIntakeDetail','ServiceIntakeDetail','workshop.appointments.read and locations.all'),
      patch:showroomWrite('workshopIntakeTriage','workshop.appointments.manage and locations.all',planning.triageInput),
    },
    '/v1/staff/workshop/intake/{id}/attachments/{attachmentId}': {
      get: { ...showroomBinary('workshopIntakeAttachment', true), parameters: [id, { ...id, name: 'attachmentId' }],
        description: 'Requires workshop.appointments.read and locations.all.' },
    },
    '/v1/staff/workshop/intake/{id}/activity': {
      get:showroomScopedList('workshopIntakeActivity','ServiceIntakeActivity','workshop.appointments.read and locations.all'),
      post:showroomWrite('workshopIntakeAddActivity','workshop.appointments.manage and locations.all',planning.intakeActivity,true,false),
    },
    '/v1/staff/workshop/intake/{id}/lifecycle': {patch:showroomWrite('workshopIntakeLifecycle','workshop.appointments.manage and locations.all',planning.intakeTransition)},
    '/v1/staff/workshop/technical-team': {
      get:showroomList('workshopTechnicalTeam','WorkshopTechnicalMember','WorkshopTechnicalSummary','workshop.appointments.read and locations.all',[
        query('q',{type:'string',maxLength:120}),query('locationId',uuid),query('role',{type:'string'}),query('universe',{type:'string'}),
        query('competencyId',uuid),query('certification',{type:'string'}),query('active',{type:'string'}),query('availability',{type:'string'}),
        query('assigned',{type:'string'}),query('sort',{type:'string'}),query('day',{type:'string',format:'date'}),
      ]),
    },
    '/v1/staff/workshop/technical-team/options': {get:{...detail('workshopTechnicalOptions','WorkshopTechnicalOptions','workshop.appointments.read and locations.all'),parameters:[]}},
    '/v1/staff/workshop/technical-team/member': {post:showroomWrite('workshopTechnicalProfile','workshop.appointments.manage and locations.all',technicalTeam.teamProfile,false,false)},
    '/v1/staff/workshop/technical-team/member/{id}': {get:{...detail('workshopTechnicalMember','WorkshopTechnicalMember','workshop.appointments.read and locations.all'),
      parameters:[id,query('locationId',uuid,true)]}},
    '/v1/staff/workshop/technical-team/member/{id}/competency': {patch:showroomWrite('workshopTechnicalAssignCompetency','workshop.appointments.manage and locations.all',technicalTeam.competencyAssignment)},
    '/v1/staff/workshop/technical-team/member/{id}/certifications': {post:showroomWrite('workshopTechnicalCertification','workshop.appointments.manage and locations.all',technicalTeam.certificationInput)},
    '/v1/staff/workshop/technical-team/competencies': {post:showroomWrite('workshopTechnicalCreateCompetency','workshop.appointments.manage and locations.all',technicalTeam.competencyInput,false,false)},
    '/v1/staff/workshop/technical-team/requirements': {post:showroomWrite('workshopTechnicalRequirement','workshop.appointments.manage and locations.all',technicalTeam.serviceCompetency,false,false)},
    '/v1/staff/workshop/technical-team/certification-requirements': {post:showroomWrite('workshopTechnicalCertificationRequirement','workshop.appointments.manage and locations.all',technicalTeam.serviceCertification,false,false)},
    '/v1/staff/workshop/technical-team/week': {get:{...detail('workshopTechnicalWeek','WorkshopTechnicalWeek','workshop.appointments.read and locations.all'),
      parameters:[query('locationId',uuid,true),query('from',{type:'string',format:'date'},true)]}},
    '/v1/staff/workshop/technical-team/workload': {get:{...detail('workshopTechnicalWorkload','WorkshopTechnicalWorkload','workshop.appointments.read and locations.all'),
      parameters:[query('locationId',uuid,true),query('from',{type:'string',format:'date'},true)]}},
    '/v1/staff/workshop/certification-files/{id}': {
      post:mutation('workshopCertificationFileStart','ShowroomAssetPresign','workshop.appointments.manage and locations.all',technicalTeam.certificationFile,true),
      get:{...detail('workshopCertificationFile','Identifier','workshop.appointments.manage and locations.all'),
        responses:{200:{description:'Private certification evidence',content:{'application/pdf':{schema:{type:'string',format:'binary'}}}}}},
    },
    '/v1/staff/workshop/certification-files/{id}/complete': {post:showroomWrite('workshopCertificationFileComplete','workshop.appointments.manage and locations.all',technicalTeam.certificationFileComplete)},
    '/v1/staff/workshop/planning': {
      get:showroomList('workshopPlanning','WorkshopPlanningRow','WorkshopPlanningSummary','workshop.appointments.read and access to the workshop location',[
        ...searchParams, {...query('from',date),required:true}, {...query('to',date),required:true},query('locationId',uuid),
        query('technicianId',uuid),query('resourceId',uuid),query('status',statuses),
        query('category',schema(planning.intakeCreate.shape.category)),query('sort',{enum:['asc','desc']}),
        query('only',{enum:['appointments','unassigned']}),query('universe',schema(showroom.universe)),
      ]),
      post:showroomWrite('workshopPlanningCreate','workshop.appointments.manage and customers.read',planning.intakeCreate,false,false),
    },
    '/v1/staff/workshop/planning/options': {
      get:{...detail('workshopPlanningOptions','WorkshopPlanningOptions','workshop.appointments.read and access to the workshop location'),parameters:[query('locationId',uuid),query('includeInactiveResources',{type:'string',enum:['yes']})]},
    },
    '/v1/staff/workshop/planning/capacity': {
      get:{...detail('workshopPlanningCapacity','WorkshopPlanningCapacity','workshop.appointments.read and access to the workshop location'),
        parameters:[{...query('locationId',uuid),required:true},{...query('day',date),required:true}]},
    },
    '/v1/staff/workshop/planning/{id}': {get:detail('workshopPlanningDetail','WorkshopPlanningDetail','workshop.appointments.read and access to the workshop location')},
    '/v1/staff/workshop/planning/{id}/reception': {patch:showroomWrite('workshopPlanningReception','workshop.appointments.manage and locations.all',planning.receptionInput)},
    '/v1/staff/workshop/planning/{id}/slot': {patch:showroomWrite('workshopPlanningSlot','workshop.appointments.manage and locations.all',planning.appointmentSlot)},
    '/v1/staff/workshop/planning/{id}/cancel': {patch:showroomWrite('workshopPlanningCancel','workshop.appointments.manage and locations.all',planning.planCancel)},
    '/v1/staff/workshop/planning/resources': {post:showroomWrite('workshopPlanningResource','workshop.appointments.manage and locations.all',planning.resourceInput,false,false)},
    '/v1/staff/workshop/planning/hours': {post:showroomWrite('workshopPlanningHours','workshop.appointments.manage and locations.all',planning.hourInput,false,false)},
    '/v1/staff/workshop/planning/blocks': {post:showroomWrite('workshopPlanningBlock','workshop.appointments.manage and locations.all',planning.blockInput,false,false)},
    '/v1/staff/workshop/planning/blocks/{id}': {patch:{...showroomWrite('workshopPlanningUnblock','workshop.appointments.manage and locations.all',z.strictObject({})),requestBody:undefined}},
    '/v1/staff/workshop/calendar': { get: { ...list('readWorkshopCalendar','WorkshopCalendarEntry','workshop.appointments.read and locations.all'),
      parameters: [...pageParams,{ ...query('from',date),required:true },{ ...query('to',date),required:true }] } },
    '/v1/staff/workshop/calendar/summary': { get: { ...list('readWorkshopSummary','WorkshopCounts','workshop.appointments.read, locations.all and reports.read'),
      parameters: [...pageParams,{ ...query('from',date),required:true },{ ...query('to',date),required:true }] } },
    '/v1/staff/me': {
      get: { operationId: 'staffProfile', tags: ['Staff identity'], security: session,
        responses: { 200: response(object({ id: uuid, email: string, name: string,
          permissions: { type: 'array', items: string }, roles: { type: 'array', items: string } }), 'Staff profile'), 401: error } },
    },
    '/v1/account/email/start': {
      post: { operationId: 'startWebsiteEmailLogin', tags: ['Website account'], security: [{ websiteBridge: [] }],
        description: 'Sends a six-digit code that expires in ten minutes.',
        requestBody: body(schema(websiteIdentity.websiteEmailInput)),
        responses: { 202: response(schema(websiteIdentity.websiteChallenge), 'Code sent'), 400: error, 401: error, 429: error, 503: error } },
    },
    '/v1/account/email/verify': {
      post: { operationId: 'verifyWebsiteEmailLogin', tags: ['Website account'], security: [{ websiteBridge: [] }],
        description: 'Verifies a one-use code, creates an account on first access, and issues a revocable session.',
        requestBody: body(schema(websiteIdentity.websiteCodeInput)),
        responses: { 200: response(schema(websiteIdentity.websiteSession), 'Website session'), 400: error, 401: error, 503: error } },
    },
    '/v1/account/me': {
      get: { operationId: 'websiteAccount', tags: ['Website account'], security: [{ websiteSession: [] }],
        responses: { 200: response(schema(websiteIdentity.websiteAccount), 'Verified website identity'), 401: error } },
    },
    '/v1/account/preparation': {
      post: { operationId:'websitePreparation', tags:['Website account'],security:[{ websiteSession:[] }],
        description:'Read progress for a published checklist or replace it with a version-checked snapshot. Send empty states to reset.',
        requestBody:body(schema(preparationRequest)),responses:{200:response(schema(preparationResponse),'Personal progress'),400:error,401:error,404:error,409:error} },
    },
    '/v1/account/saved': {
      get: { operationId: 'readWebsiteSavedLists', tags: ['Website account'], security: [{ websiteSession: [] }],
        responses: { 200: response(schema(savedLists), 'Saved vehicles, favorites and kits'), 401: error } },
      post: { operationId: 'updateWebsiteSavedLists', tags: ['Website account'], security: [{ websiteSession: [] }],
        description: 'Applies a batch of item changes to the authenticated account. Retrying the same change ID is idempotent.',
        requestBody: body(schema(savedListChanges)),
        responses: { 200: response(schema(savedLists), 'Updated saved lists'), 400: error, 401: error, 409: error } },
    },
    '/v1/account/logout': {
      post: { operationId: 'websiteAccountLogout', tags: ['Website account'], security: [{ websiteSession: [] }],
        responses: { 204: { description: 'Session revoked' }, 401: error } },
    },
    '/v1/staff/session/email/start': {
      post: { operationId: 'startStaffEmailLogin', tags: ['Staff identity'], security: km0Bridge,
        description: 'Requests a six-digit code valid for 15 minutes for a provisioned KM0 administrator. A valid email receives a generic response.',
        requestBody: body(schema(emailLoginInput)),
        responses: { 202: response(schema(emailLoginAccepted), 'Request accepted'), 400: error, 401: error, 503: error } },
    },
    '/v1/staff/session/email/verify': {
      post: { operationId: 'verifyStaffEmailLogin', tags: ['Staff identity'], security: km0Bridge,
        description: 'Consumes a valid email code exactly once and returns a revocable 24-hour session to the KM0 server.',
        requestBody: body(schema(emailVerifyInput)),
        responses: { 200: response(schema(emailVerifiedSession), 'Staff session'), 400: error, 401: error, 503: error } },
    },
    '/v1/staff/session/local-login': {
      post: { operationId: 'localStaffLogin', tags: ['Staff identity'], security: session,
        description: 'Starts a 24-hour access window for an active development session.',
        responses: { 200: response(object({ expiresAt: timestamp }), 'Local session expiration'), 401: error } },
    },
    '/v1/staff/session/logout': {
      post: { operationId: 'staffLogout', tags: ['Staff identity'], security: session,
        responses: { 204: { description: 'Session revoked' }, 401: error } },
    },
    '/v1/staff/locations': {
      get: { operationId: 'listStaffLocations', tags: ['Staff organisation'], security: session,
        description: 'Requires locations.read. Results are scoped to assigned locations unless locations.all is granted.',
        parameters: [query('limit', {type:'integer', minimum:1, maximum:100, default:100}), pageParams[1],
          query('q', {type:'string',maxLength:120}), query('includeInactive', {enum:['0','1']})],
        responses: { 200: response(pageOf('Location'), 'Accessible locations'), 400: error, 401: error, 403: error } },
      post: { operationId: 'createStaffLocation', tags: ['Staff organisation'], security: session,
        description: 'Requires locations.manage and locations.all.',
        requestBody: body(schema(locationBody)),
        responses: { 201: response(ref('Location'), 'Location created'), 400: error, 401: error, 403: error, 409: error } },
    },
    '/v1/staff/locations/{id}': {
      get: { ...detail('getStaffLocation', 'Location', 'locations.read'), tags: ['Staff organisation'] },
      patch: { ...mutation('updateStaffLocation', 'Location', 'locations.manage and locations.all', updateLocationBody, true),
        tags: ['Staff organisation'],
        responses: { 200: response(ref('Location'), 'Location updated'), 400: error, 401: error, 403: error, 404: error, 409: error } },
    },
    '/health': { get: { ...ready, operationId: 'legacyHealth' } },
    '/health/live': { get: { operationId: 'liveness', tags: ['Health'], responses: { 200: response(ref('Health'), 'Alive') } } },
    '/health/ready': { get: { ...ready, operationId: 'readiness' } },
    '/v1/requests': {
      post: {
        tags: ['Legacy public'], operationId: 'submitRequest',
        description: 'Public intake for quotes and legacy local appointments. In production, submit service requests through /v1/public/workshop/service-requests. Quotes require at least one contact channel.',
        parameters: [{ name: 'Idempotency-Key', in: 'header', schema: { type: 'string', pattern: '^[A-Za-z0-9._:-]{1,128}$' } }],
        requestBody: body(ref('Submission')),
        responses: { 201: response(ref('Receipt'), 'Submission receipt'), 400: error, 409: error, 410: error, 413: error },
      },
      get: {
        tags: ['Legacy staff'], operationId: 'listRequests', security: bearer,
        parameters: [query('kind', requestType), query('status', statuses),
          query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 25 }),
          query('offset', { type: 'integer', minimum: 0, maximum: 2147483647, default: 0 })],
        responses: { 200: response(ref('RequestPage'), 'Requests ordered by newest first'), 400: error, 401: error },
      },
    },
    '/v1/requests/{id}': {
      get: {
        tags: ['Legacy staff'], operationId: 'getRequest', security: bearer, parameters: [id],
        responses: { 200: response(ref('RequestDetail'), 'Request with chronological history'), 400: error, 401: error, 404: error },
      },
    },
    '/v1/requests/{id}/status': {
      patch: {
        tags: ['Legacy staff'], operationId: 'updateRequestStatus', security: bearer, parameters: [id],
        description: 'Requires the current version. Only appointments accept confirmedDate. Null clears the date.',
        requestBody: body(schema(statusUpdate)),
        responses: { 200: response(ref('RequestDetail'), 'Updated request'), 400: error, 401: error, 404: error, 409: error },
      },
    },
  },
  components: {
    securitySchemes: { staffBearer: { type: 'http', scheme: 'bearer' }, staffSession: { type: 'http', scheme: 'bearer' },
      websiteBridge: { type: 'apiKey', in: 'header', name: 'X-Estbike-Auth-Key' },
      websiteSession: { type: 'http', scheme: 'bearer' },
      km0Bridge: { type: 'apiKey', in: 'header', name: 'X-KM0-Auth-Key' } },
    schemas: {
      ShowroomDocument: schema(showroom.documentRow),
      ShowroomDocumentSummary: schema(showroom.documentSummary),
      ShowroomDocumentAssociation: schema(showroom.documentAssociationRow),
      ShowroomOem: schema(showroom.oemRow),
      ShowroomOemSummary: schema(showroom.oemSummary),
      ShowroomImportBatch: schema(showroom.referenceImportBatch),
      ShowroomRevision: object({id:uuid,revision:version}),
      ShowroomOption: schema(showroom.showroomOption),
      ShowroomManufacturerRow: schema(showroom.manufacturerRow),
      ShowroomManufacturerDetail: schema(showroom.manufacturerDetail),
      ShowroomManufacturerSummary: schema(showroom.manufacturerSummary),
      ShowroomModelRow: schema(showroom.modelRow),
      ShowroomModelDetail: schema(showroom.modelDetail),
      ShowroomModelSummary: schema(showroom.modelSummary),
      ShowroomConfigurationRow: schema(showroom.configurationEntry),
      ShowroomConfigurationDetail: schema(showroom.configurationDetail),
      ShowroomConfigurationsSummary: schema(showroom.configurationsSummary),
      ShowroomListingRow: schema(showroom.listingEntry),
      ShowroomListingDetail: schema(showroom.listingEntry),
      ShowroomListingEnquiry: schema(showroom.listingEnquiry),
      ShowroomListingsSummary: schema(showroom.listingsSummary),
      ShowroomAudit: schema(showroom.showroomAudit),
      VehicleFitmentDirectory: schema(fitment.fitmentDirectory),
      VehicleFitmentRecord: schema(fitment.fitmentRecord),
      VehicleFitmentOption: schema(fitment.fitmentProduct.extend({variantLabel:z.string().nullable(),mode:z.string().nullable()})),
      VehicleFitmentRevision: schema(z.object({id:z.uuid(),revision:z.uuid()})),
      PublicVehicleAccessory: schema(fitment.publicAccessory),
      ShowroomCompatibility: schema(showroom.compatibilityRow),
      ShowroomQuotation: schema(showroom.quotationRow),
      ShowroomAsset: schema(showroom.mediaItem),
      ShowroomAssetPresign: schema(showroom.mediaPresign),

      PromotionAuditEvent: schema(promotionAuditEvent),
      PromotionCampaign: schema(campaignResult),
      PromotionCode: schema(codeSummary),
      PromotionCodeCreated: schema(codeCreated),
      PromotionPolicy: schema(policyResult),
      PromotionPartner: schema(partnerResult),
      PromotionCart: schema(cartResult),
      PromotionReport: schema(campaignReport),
      SalesDetail: { allOf: [ref('RequestDetail'), object({ assignedTo: nullableString, assignedToName: nullableString, assignments: { type: 'array',
        items: object({ previousStaffId: nullableString, staffId: uuid, staffName:string, changedBy: uuid, changedAt: timestamp, version }),
      } })] },
      WebsitePage: object({
        path: string, template: string, kind: string, redirectTo: nullableString,
        data: { type: 'object', additionalProperties: true },
      }),
      WebsitePageContent: { allOf: [ref('WebsitePage'), object({
        sections: { type: 'array', items: object({ section: string, collection: string, key: string, payload: {} }) },
        listing: { type: ['object', 'null'], additionalProperties: true }, isDemo: { const: true },
      })] },
      DemoCollection: object({ name: string, audience: { enum: ['public', 'staff'] },
        sources: { type: 'array', items: string }, count: { type: 'integer' }, isDemo: { const: true } }),
      DemoRecord: object({ key: string, source: string, ordinal: { type: 'integer' },
        payload: { type: 'object', additionalProperties: true }, canonicalId: nullableString, isDemo: { const: true } }),
      SupplierDirectoryRow: object({ id: uuid, code: string, name: string, sourceId: uuid, profile: schema(supplierProfile), version }),
      CatalogueOption: object({ id: uuid, label: string }),
      ImportListRow: object({ id: uuid, supplier: string, stagedAt: timestamp, appliedAt: nullableDate, status: { enum: ['staged', 'reviewed'] }, rowCount: { type: 'integer' } }),
      ExchangeRateRow: object({ id: uuid, baseCurrency: string, quoteCurrency: string, rate: string, effectiveDate: date, source: string }),
      PricingRuleRow: object({ id: uuid, code: string, type: { enum: ['markup', 'gross_margin'] }, basisPoints: { type: 'integer' } }),
      ProductCompatibilityRule: fitmentRule, ProductCompatibilityPage: fitmentPage,
      ProductCompatibilityRevision: object({ ...fitmentReviewFields, archived:boolean, verification:schema(fitment.verification) }),
      CompatibilityRow: object({ id: uuid, product: string, vehicle: string, sku: string, verdict: schema(compatibilityVerdict), reviewedAt: timestamp, evidence: string }),
      SkuPriceRow: object({ id: uuid, sku: string, name: string, label: string, amountMinor: nullableString, currency: nullableString, recordedAt: nullableDate }),
      MovementRow: object({ id: uuid, sku: string, product: string, delta: { type: 'integer' }, physicalAfter: { type: 'integer' }, physicalBefore: { type: 'integer' }, reason: string, recordedAt: timestamp, operator: string }),
      SupplierSource: object({ id: uuid, sourceId: uuid }),
      ImportBatch: object({ id: uuid, counts: object(Object.fromEntries(
        ['new', 'changed', 'unchanged', 'missing', 'invalid'].map(key => [key, { type: 'integer' }]),
      )) }),
      ImportRow: object({ rowNumber: { type: 'integer' }, sku: nullableString,
        source: { type: 'array', items: string }, normalized: { type: ['object', 'null'] },
        changeType: { enum: ['new', 'changed', 'unchanged', 'missing', 'invalid'] }, errorMessage: nullableString }),
      ImportReview: object({ id: uuid, status: { const: 'reviewed' } }),
      RecordedPrice: object({ id: uuid, currency: { enum: ['EUR', 'RON'] }, amountMinor: string, compareAtMinor: nullableString, recordedAt: timestamp, operator: string }),
      StockComparison: schema(comparisonRun), DelegationPolicy: schema(delegatedPolicy), DelegatedRole: schema(roleResult),
      ShowroomReference: schema(showroomReferenceRow), InventorySettings: schema(inventorySettings),
      IntegrationStatus: schema(integrationStatus), ExchangeQuote: schema(exchangeQuoteRow),
      EstimateRow: schema(estimateRow), OrderRow: schema(orderRow), ReturnRow: schema(returnRow), SalesSummary: schema(salesSummary),
      CommercialOffer: schema(commercialOffer), WorkshopOrderRow: schema(workshopOrderRow), TeamMember: schema(teamMember),
      StaffAuditRow: schema(staffAuditRow), StaffTask: schema(staffTask), StaffNotification: schema(staffNotification),
      StaffDirectoryEntry: schema(staffDirectoryEntry), StaffRole: schema(staffRole), VehicleListing: schema(vehicleListing),
      WorkshopPart: schema(workshopParts.partRow),
      WorkshopPartDetail: schema(workshopParts.partDetail),
      WorkshopPartsSummary: schema(workshopParts.partSummary),
      WorkshopHistory: schema(serviceHistory.historyRow),
      WorkshopHistoryDetail: schema(serviceHistory.historyDetail),
      WorkshopHistorySummary: schema(serviceHistory.historySummary),
      WorkshopHistoryAddendum: schema(serviceHistory.historyAddendumRow),
      WorkshopJob: schema(jobs.jobRow),
      WorkshopJobSummary: schema(jobs.jobSummary),
      WorkshopJobOperation: schema(jobs.jobOperationRow),
      WorkshopQuotation: schema(jobs.quotationRow),
      WorkshopQuotationSummary: schema(jobs.quotationSummary),
      WorkshopQuotationLine: schema(jobs.quoteLineRow),
      ServiceIntakeRow: schema(planning.intakeEntry),
      PublicServiceInput: schema(service.publicServiceInput),
      ServiceIntakeDetail: schema(planning.intakeDetail),
      ServiceIntakeSummary: schema(planning.intakeSummary),
      ServiceIntakeActivity: schema(planning.intakeActivityRow),
      WorkshopTechnicalMember: schema(technicalTeam.teamRow),
      WorkshopTechnicalSummary: schema(technicalTeam.teamSummary),
      WorkshopTechnicalOptions: schema(technicalTeam.teamOptions),
      WorkshopTechnicalWeek: schema(technicalTeam.teamWeek),
      WorkshopTechnicalWorkload: schema(technicalTeam.teamWorkload),
      WorkshopPlanningRow: schema(planning.appointmentRow),
      WorkshopPlanningDetail: schema(planning.appointmentDetail),
      WorkshopPlanningSummary: schema(planning.calendarSummary),
      WorkshopPlanningOptions: schema(planning.workshopOptions),
      WorkshopPlanningCapacity: schema(planning.setupView),
      WorkshopCalendarEntry: schema(workshopCalendarEntry), WorkshopCounts: schema(workshopCounts),
      AppliedSupplierOffer: schema(appliedSupplierOffer), ImportApplication: schema(importPlan), VariantMargin: schema(marginView), StockReservation: schema(stockReservation),
      StockRecord: object({ variantId: uuid, sku: string, product: string, physicalQuantity: { type: 'integer', minimum: 0 }, reservedQuantity: { type: 'integer', minimum: 0 }, availableQuantity: { type: 'integer', minimum: 0 } }),
      StockMovement: object({ id: uuid, physicalQuantity: { type: 'integer', minimum: 0 } }),
      Identifier: object({ id: uuid }),
      VariantIdentifier: object({ id: uuid, listingId: uuid }),
      Publication: object({ id: uuid, publishedAt: timestamp }),
      PublishedProductRevision: object({ id: uuid, publishedAt: timestamp, version }),
      ProductPublication: object({ id: uuid, publishedAt: nullableDate, version }),
      Customer: object({ id: uuid, name: string, email: nullableString, phone: nullableString, createdAt: timestamp }),
      Manufacturer: object({ id: uuid, slug: string, name: string, description: nullableString, publishedAt: nullableDate, isDemo: boolean }),
      Vehicle: vehicle,
      VehicleDetail: { allOf: [vehicle, object({ variants: { type: 'array', items: object({
        id: uuid, code: string, label: string, modelYear: { type: 'integer' }, specifications: attrs,
        listing: { anyOf: [object({ id: uuid, saleMode: string }), { type: 'null' }] },
      }) } })] },
      ProductCategory: object({ id: uuid, slug: string, name: string, parentId: nullableString, isDemo: boolean }),
      ProductRevision: object({ id: uuid, version }),
      Product: product,
      ProductBrand: object({ id: uuid, isDemo: boolean, slug: string, name: string, description: nullableString, hasLogo: boolean, version }),
      BrandLogo: object({ logo: nullableString }),
      UsedAttribute: object({ level: { enum: ['product', 'sku'] }, key: string, value: string, productCount: { type: 'integer' } }),
      ProductAttributeChoice:schema(attributeChoice), ProductWorkspace:schema(workspace), RelationshipCard:schema(card),
      ProductUpload:object({uploadId:uuid,url:string,fields:{type:'object',additionalProperties:string}}),
      CreatedVariants:object({id:uuid,version,variants:{type:'array',items:object({id:uuid,sku:string})}}),
      ProductDetail: { allOf: [product, object({
        brandName: nullableString,
        storefront: object({
          universeIds: { type: 'array', items: { type: 'string', enum: ['moto', 'velo', 'atv-ssv', 'snow', 'marine'] } },
          productTypes: { type: 'array', items: string }, materials: { type: 'array', items: string },
          ridingStyles: { type: 'array', items: string }, allowPreorder: boolean,
        }),
        filterFacts: object({
          variantDimensions: { type: 'array', items: schema(variantDimension) },
          colourComponents: { type: 'object', additionalProperties: { type: 'array', items: string } },
          sizes: { type: 'array', items: string }, colours: { type: 'array', items: string },
          priceMinor: nullableString, compareAtMinor: nullableString,
          availability: { type: ['string', 'null'], enum: ['in-stock', 'limited', 'preorder', 'unavailable', null] },
          discounted: { type: ['boolean', 'null'] }, averageRating: { type: ['number', 'null'] },
          compatibleVehicles: { type: 'array', items: string },
        }),
        variants: { type: 'array', items: object({
        id: uuid, sku: string, label: string, attributes: attrs, demoPriceMinor: nullableString, demoStockQuantity: nullableInteger,
      }) } })] },
      Location: object({ id: uuid, slug: string, name: string, capabilities: { type: 'array', items: string },
        address: nullableString, active: boolean, revision: { type: 'integer' }, serviceBookingEnabled: boolean }),
      Health: object({ status: { const: 'ok' } }),
      Error: object({
        statusCode: { type: 'integer' },
        message: { anyOf: [string, { type: 'array', items: string }] }, error: string,
      }, ['statusCode', 'message']),
      Submission: submissionSchema,
      Receipt: object({ id: uuid, kind: requestType, status: statuses, createdAt: timestamp }),
      Request: {
        allOf: [responseSubmission, object({ id: uuid, status: statuses, version, createdAt: timestamp,
          updatedAt: timestamp, confirmedDate: date }, ['id', 'status', 'version', 'createdAt', 'updatedAt'])],
      },
      RequestDetail: { allOf: [ref('Request'), object({ history: { type: 'array', items: history } })] },
      RequestPage: object({ items: { type: 'array', items: ref('Request') }, limit: { type: 'integer' },
        offset: { type: 'integer' }, hasMore: { type: 'boolean' } }),
    },
  },
};
