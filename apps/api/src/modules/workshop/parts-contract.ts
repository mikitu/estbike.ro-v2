import {z} from 'zod';
import {canonicalId,label,pageQuery} from '../../core/commercial';

const id=canonicalId,quantity=z.number().int().min(1).max(1000000),count=z.number().int().nonnegative();
export const partsFilters=pageQuery.extend({
  q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),orderId:id.optional(),workshopId:id.optional(),shortage:z.enum(['yes']).optional(),
});
export const requirement=z.strictObject({
  workshopId:id,orderId:id.nullable(),variantId:id.nullable(),title:label,quantity,note:z.string().trim().max(1000),
});
export const warehouseConfig=z.strictObject({workshopId:id,warehouseId:id});
export const partHold=z.strictObject({reservationId:id,quantity,duration:z.number().int().min(1).max(10080),reference:label});
export const partIssue=z.strictObject({reservationId:id,action:z.enum(['release','issue'])});
export const partUse=z.strictObject({id,kind:z.enum(['consumed','returned','defective']),quantity,reference:label});
export const procurement=z.strictObject({supplierId:id.nullable(),quantity,reference:label});
export const procurementClose=z.strictObject({status:z.enum(['closed','cancelled'])});
export const partRow=z.object({
  id,orderId:id.nullable(),orderReference:z.string().nullable(),workshopId:id,workshop:z.string(),variantId:id.nullable(),productId:id.nullable(),
  sku:z.string().nullable(),gtin:z.string().nullable(),title:z.string(),quantity,note:z.string(),createdAt:z.iso.datetime(),cancelled:z.boolean(),
  held:count,issued:count,consumed:count,shortage:count,available:z.number().int().nullable(),warehouseId:id.nullable(),warehouse:z.string().nullable(),
});
export const partSummary=z.object({required:count,held:count,issued:count,consumed:count,shortage:count});
export const partReservation=z.object({id,quantity,status:z.string(),warehouse:z.string(),movementId:id.nullable()});
export const partIssueRow=z.object({id,quantity,disposed:count,warehouse:z.string(),issuedAt:z.iso.datetime(),movementId:id});
export const partHistory=z.object({id,kind:z.string(),quantity,reference:z.string(),createdAt:z.iso.datetime(),movementId:id.nullable(),actor:z.string()});
export const procurementRow=z.object({id,quantity,reference:z.string(),supplier:z.string().nullable(),status:z.string(),createdAt:z.iso.datetime()});
export const partDetail=partRow.extend({
  reservations:z.array(partReservation),issues:z.array(partIssueRow),history:z.array(partHistory),procurement:z.array(procurementRow),
});
