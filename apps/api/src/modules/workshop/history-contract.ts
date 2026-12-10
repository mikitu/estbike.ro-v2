import {z} from 'zod';
import {canonicalId,pageQuery} from '../../core/commercial';

const id=canonicalId,date=z.iso.date(),count=z.number().int().nonnegative();
const types=z.enum(['completed_order','legacy_order','external_record']);
export const historyFilters=pageQuery.extend({
  q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),locationId:id.optional(),category:z.string().max(40).optional(),
  subjectId:id.optional(),from:date.optional(),to:date.optional(),sort:z.enum(['recent','oldest']).optional(),
});
export const historyRow=z.object({
  id,orderId:id.nullable(),reference:z.string().nullable(),workshopId:id,location:z.string(),recordType:types,happenedAt:z.iso.datetime(),
  category:z.string(),customer:z.string(),vehicle:z.string(),summary:z.string(),sourceReference:z.string().nullable(),
  used:count.nullable(),lastReading:z.string().nullable(),readingUnit:z.string().nullable(),identified:z.boolean(),
});
export const historySummary=z.object({total:count,lastYear:count,vehicles:count,parts:count});
export const historyDetail=historyRow.extend({snapshot:z.record(z.string(),z.unknown()),related:z.array(historyRow)});
export const historyManual=z.strictObject({
  locationId:id,day:date,category:z.enum(['intretinere','frane','suspensie','diagnoza','upgrade','sezonier','alta','warranty','campaign']),
  customerId:id,vehicle:z.string().trim().min(1).max(250),summary:z.string().trim().min(1).max(4000),
  sourceReference:z.string().trim().min(1).max(250),
});
export const historyAddendum=z.strictObject({
  kind:z.enum(['correction','recommendation']),note:z.string().trim().min(1).max(2000),reference:z.string().trim().min(1).max(250),
  dueOn:date.nullable(),
});
export const historyAddendumRow=historyAddendum.extend({id,actor:z.string(),recordedAt:z.iso.datetime()});
