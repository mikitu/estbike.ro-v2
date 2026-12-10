import { z } from 'zod';
import { canonicalId,label,pageQuery } from '../../core/commercial';
import { calendarFilters,setupView } from './planning-contract';

const id=canonicalId,nullableId=id.nullable(),number=z.number().int().nonnegative(),rev=z.number().int().positive();
const text=z.string(),date=z.iso.date(),dateTime=z.iso.datetime();
const notes=z.string().trim().max(500).regex(/^[^\x00]*$/);
const universe=z.enum(['moto','velo','atv-ssv','snow','marine']);
const certificationState=z.enum(['valid','expired','unknown','indefinite','expiring']);
export const teamFilter=pageQuery.extend({
  q:notes.max(120).optional(),locationId:id.optional(),role:label.optional(),universe:universe.optional(),competencyId:id.optional(),
  certification:certificationState.optional(),active:z.enum(['active','inactive']).optional(),
  availability:z.enum(['available','allocated','unknown','off']).optional(),assigned:z.enum(['yes','no']).optional(),
  sort:z.enum(['name','role','workload']).optional(),day:date.optional(),
});
export const teamProfile=z.strictObject({staffId:id,locationId:id,active:z.boolean(),expectedRevision:rev.nullable(),
  role:label,universes:z.array(universe).max(5).refine(values=>new Set(values).size===values.length),
});
export const competencyInput=z.strictObject({name:label,category:notes.max(120),universe:universe.nullable(),manufacturerId:nullableId});
export const competencyAssignment=z.strictObject({competencyId:id,active:z.boolean(),verified:z.boolean(),note:notes})
  .refine(value=>!value.verified||value.active,{path:['verified']});
const certificationFields=z.strictObject({id:id.optional(),expectedRevision:rev.optional(),title:label,issuer:label,
  manufacturerId:nullableId,reference:notes.max(120),issuedOn:date.nullable(),expiresOn:date.nullable(),
  indefinite:z.boolean(),verified:z.boolean(),active:z.boolean(),notes,
});
export const certificationInput=certificationFields.refine(value=>Boolean(value.id)===Boolean(value.expectedRevision)&&!(value.indefinite&&value.expiresOn)
  &&(!value.issuedOn||!value.expiresOn||value.issuedOn<=value.expiresOn),{path:['expiresOn']});
export const serviceCompetency=z.strictObject({locationId:id,category:calendarFilters.shape.category.unwrap(),competencyId:id,required:z.boolean()});
export const serviceCertification=z.strictObject({locationId:id,category:calendarFilters.shape.category.unwrap(),
  manufacturerId:id,title:label,required:z.boolean()});
const competencyRow=competencyInput.extend({id,manufacturer:text.nullable()});
const assignedCompetency=competencyRow.extend({verifiedAt:dateTime.nullable(),verifiedBy:text.nullable(),note:text,active:z.boolean()});
const certificationRow=certificationFields.omit({id:true,expectedRevision:true,verified:true}).extend({id,revision:rev,manufacturer:text.nullable(),
  verifiedAt:dateTime.nullable(),verifiedBy:text.nullable(),status:certificationState,evidence:z.object({id,filename:text}).array()});
export const teamRow=z.object({
  staffId:id,locationId:id,name:text,location:text,role:text.nullable(),universes:universe.array(),active:z.boolean(),revision:rev,
  competencies:assignedCompetency.array(),certifications:certificationRow.array(),orders:number,available:number.nullable(),
  allocated:number,availability:z.enum(['available','allocated','unknown','off']),
});
export const teamSummary=z.object({members:number,active:number,available:number,orders:number,minutes:number.nullable(),
  from:date,to:date,day:date});
export const teamOptions=z.object({locations:z.array(z.object({id,name:text})),staff:z.array(z.object({id,name:text})),
  competencies:competencyRow.array(),roles:text.array(),requirements:z.array(z.object({locationId:id,category:text,competencyId:id})),
  certificationRequirements:z.array(z.object({id,locationId:id,category:text,manufacturerId:id,manufacturer:text,title:text}))});
export const teamWeek=z.object({from:date,to:date,days:setupView.array()});
export const teamWorkload=z.object({from:date,to:date,staff:z.object({id,name:text}).array(),items:z.object({
  staffId:nullableId,appointments:number,scheduledMinutes:number,activeOrders:number,operations:number,expectedMinutes:number,actualMinutes:number,
}).array()});
export const certificationFile=z.strictObject({filename:z.string().trim().min(1).max(180).regex(/^[^\x00-\x1f"\\/]+$/),bytes:z.number().int().min(5).max(10_485_760)});
export const certificationFileComplete=z.strictObject({uploadId:id});
