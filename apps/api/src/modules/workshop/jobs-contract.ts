import {z} from 'zod';
import {canonicalId,label,pageQuery} from '../../core/commercial';

const date=z.iso.date(),rev=z.number().int().positive(),id=canonicalId,nullableId=id.nullable();
const summary=z.string().trim().min(1).max(2000),note=z.string().trim().max(2000);
export const jobStage=z.enum(['open','diagnosis','awaiting_approval','awaiting_parts','in_progress','quality','handover','delivered','cancelled','completed']);
export const jobFilters=pageQuery.extend({
  q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),locationId:id.optional(),technicianId:id.optional(),
  stage:jobStage.optional(),attention:z.enum(['yes']).optional(),universe:z.enum(['moto','velo','atv-ssv','snow','marine']).optional(),
});
export const jobUpdate=z.strictObject({expectedRevision:rev,summary,technicianId:nullableId,diagnosis:z.string().trim().max(4000),expectedOn:date.nullable()});
export const jobMove=z.strictObject({expectedRevision:rev,stage:jobStage.exclude(['completed']),note});
export const jobQuality=z.strictObject({expectedRevision:rev,passed:z.boolean(),note:summary});
const operationState=z.enum(['pending','in_progress','completed','cancelled']);
export const jobOperation=z.strictObject({expectedRevision:rev,id:id.optional(),label,notes:note,
  plannedMinutes:z.number().int().min(1).max(1440).nullable(),technicianId:nullableId,status:operationState});
export const jobTime=z.strictObject({operationId:id,action:z.enum(['start','stop','manual']),minutes:z.number().int().min(1).max(1440).nullable(),
  note:z.string().trim().max(250)});
const count=z.number().int().nonnegative();
export const jobRow=z.object({
  id,appointmentId:id,reference:z.string(),locationId:id,location:z.string(),technicianId:nullableId,technician:z.string().nullable(),
  manufacturer:z.string(),model:z.string(),client:z.string(),summary:z.string(),stage:jobStage,revision:rev,
  arrivedAt:z.iso.datetime().nullable(),expectedOn:date.nullable(),createdAt:z.iso.datetime(),deliveredAt:z.iso.datetime().nullable(),
  diagnosis:z.string().nullable(),qualityNote:z.string().nullable(),qualityPassed:z.boolean().nullable(),handoverNote:z.string().nullable(),
  reserved:count,accepted:count,
});
export const jobSummary=z.object({open:count,working:count,waiting:count,handover:count,completed:count});
export const jobOperationRow=z.object({id,label:z.string(),notes:z.string(),plannedMinutes:z.number().int().nullable(),actualMinutes:count,
  technicianId:nullableId,technician:z.string().nullable(),status:operationState,revision:rev,running:z.boolean()});

const coin=z.enum(['RON','EUR']),amount=z.string().regex(/^(?:0|[1-9]\d{0,11})$/);
const quotationStatus=z.enum(['draft','issued','accepted','withdrawn','rejected']);
export const quotationFilters=pageQuery.extend({
  q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),orderId:id.optional(),locationId:id.optional(),status:quotationStatus.optional(),
  currency:coin.optional(),attention:z.enum(['yes']).optional(),
});
const quotationTerms={currency:coin,scope:summary,validUntil:date.nullable()};
export const quotationNew=z.strictObject({orderId:id,...quotationTerms});
export const quotationEdit=z.strictObject({expectedRevision:rev,...quotationTerms});
export const quotationState=z.strictObject({
  expectedRevision:rev,action:z.enum(['issue','accept','withdraw','reject','revision','hold','resume']),
  reference:label.optional(),method:z.enum(['in_person','written','phone','other']).optional(),reason:z.string().trim().max(250).optional(),
});
export const quoteLineKind=z.enum(['labour','part','consumable','additional']);
export const quotationLine=z.strictObject({
  expectedRevision:rev,id:id.optional(),kind:quoteLineKind,skuId:nullableId,operationId:nullableId,description:z.string().trim().min(1).max(250),
  quantity:z.number().int().min(1).max(10000000),unitMinor:amount,discount:z.number().int().min(0).max(10000),
  vat:z.number().int().min(0).max(10000),taxReference:label,priceReference:label,
});
export const quotationRemoveLine=z.strictObject({expectedRevision:rev});
export const quoteLineRow=z.object({
  id,...quotationLine.omit({expectedRevision:true,id:true}).shape,sku:z.string().nullable(),netMinor:z.string(),vatMinor:z.string(),grossMinor:z.string(),
});
export const quotationRow=z.object({
  id,orderId:id,appointmentId:id,reference:z.string(),orderReference:z.string(),versionNumber:rev,revision:rev,currency:coin,scope:z.string(),
  status:quotationStatus,validUntil:date.nullable(),attention:z.boolean(),structured:z.boolean(),onHold:z.boolean(),
  client:z.string(),manufacturer:z.string(),model:z.string(),location:z.string(),createdAt:z.iso.datetime(),acceptedAt:z.iso.datetime().nullable(),
  acceptanceReference:z.string().nullable(),approvalMethod:z.string().nullable(),predecessorId:nullableId,
  netMinor:z.string(),vatMinor:z.string(),grossMinor:z.string(),labourMinor:z.string().nullable(),partsMinor:z.string().nullable(),
});
export const quotationSummary=z.object({
  draft:count,pending:count,accepted:count,attention:count,acceptedValue:z.array(z.object({currency:coin,amountMinor:z.string()})),
});
