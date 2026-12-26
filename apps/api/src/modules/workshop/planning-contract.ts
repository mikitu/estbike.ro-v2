import { serviceAttachment } from './public-service-contract';
import { z } from 'zod';
import { canonicalId,label,pageQuery } from '../../core/commercial';
import { status,submission } from '../requests/contracts';

export const timeZone='Europe/Bucharest';
const date=z.iso.date().refine(value=>value.slice(0,4)>='1000');
const minute=z.number().int().min(0).max(1440);
const revision=z.number().int().positive();
const nullableId=canonicalId.nullable();
const note=z.string().trim().max(1000).regex(/^[^\x00]*$/);
const category=submission.options[1].shape.categoryId;
const range={from:date,to:date};
export const calendarFilters=pageQuery.extend({
  ...range,locationId:canonicalId.optional(),technicianId:canonicalId.optional(),resourceId:canonicalId.optional(),
  category:category.optional(),status:status.optional(),only:z.enum(['appointments','unassigned']).optional(),
  universe:z.enum(['moto','velo','atv-ssv','snow','marine']).optional(),sort:z.enum(['asc','desc']).optional(),q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),
}).refine(({from,to})=>Date.parse(to)>=Date.parse(from)&&Date.parse(to)-Date.parse(from)<42*86400000,{path:['to']});
export const appointmentSlot=z.strictObject({
  expectedVersion:revision,locationId:canonicalId,day:date,begin:minute,end:minute,technicianId:nullableId,resourceId:nullableId,
  confirm:z.boolean(),note,
}).refine(value=>value.begin<value.end,{path:['end']});
export const intakeCreate=z.strictObject({
  customerId:canonicalId,locationId:canonicalId,vehicle:submission.options[1].shape.vehicle,
  category,description:submission.options[1].shape.description,day:date,
});
export const planCancel=z.strictObject({expectedVersion:revision,reason:z.string().trim().min(1).max(1000)});
const target={locationId:canonicalId,technicianId:nullableId,resourceId:nullableId};
export const hourInput=z.strictObject({...target,weekday:z.number().int().min(1).max(7),open:minute,close:minute,validFrom:date.optional(),validUntil:date.optional()})
  .refine(value=>value.open<value.close&&!(value.technicianId&&value.resourceId)
    &&(!value.validUntil||Boolean(value.validFrom&&value.validUntil>=value.validFrom)),{path:['close']});
export const blockInput=z.strictObject({...target,day:date,begin:minute,end:minute,reason:z.string().trim().min(1).max(250)})
  .refine(value=>value.begin<value.end&&!(value.technicianId&&value.resourceId),{path:['end']});
export const resourceKind=z.enum(['bay','lift','diagnostics','equipment','other']);
export const resourceInput=z.strictObject({locationId:canonicalId,id:canonicalId.optional(),name:label,type:resourceKind,active:z.boolean(),capacity:z.number().int().min(1).max(20).optional()});
export const setupFilters=z.strictObject({locationId:canonicalId,day:date});
const text=z.string(), nullable=text.nullable();
export const appointmentRow=z.object({
  id:canonicalId,reference:text.nullable(),day:date,begin:minute.nullable(),end:minute.nullable(),version:revision,status,category:text,
  client:text,manufacturer:text,model:text,vehicleType:text,vehicleYear:nullable,vehicleVersion:nullable,description:text,note:nullable,
  technicianId:nullableId,technician:nullable,resourceId:nullableId,resource:nullable,
  locationId:nullableId,location:nullable,orderId:nullableId,orderStatus:nullable,
});

export const calendarSummary=z.object({today:z.number(),confirmed:z.number(),pending:z.number(),unassigned:z.number(),total:z.number()});
export const workshopOptions=z.object({locations:z.array(z.object({id:canonicalId,name:text})),
  technicians:z.array(z.object({id:canonicalId,name:text})),resources:z.array(z.object({id:canonicalId,name:text,type:resourceKind,capacity:z.number().int(),active:z.boolean()}))});
export const capacityRow=z.object({
  id:canonicalId,name:text,target:z.enum(['location','technician','resource']),open:minute.nullable(),close:minute.nullable(),
  available:z.number().int().nullable(),allocated:z.number().int(),
  blocks:z.array(z.object({id:canonicalId,begin:minute,end:minute,reason:text})),
});
export const setupView=z.object({day:date,rows:z.array(capacityRow),unassigned:z.number().int()});

export const serviceChannels=z.enum(['website','phone','email','in_person','other']);
export const manualIntake=intakeCreate.extend({source:serviceChannels.exclude(['website'])});
export const intakeStates=z.enum(['new','assessment','waiting_customer','ready','scheduled','closed','rejected','cancelled']);
export const intakePriority=z.enum(['low','normal','high']);
export const intakeFilters=pageQuery.extend({
  q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),locationId:canonicalId.optional(),technicianId:canonicalId.optional(),
  state:intakeStates.optional(),source:serviceChannels.optional(),priority:intakePriority.optional(),
  universe:z.enum(['moto','velo','atv-ssv','snow','marine']).optional(),from:date.optional(),to:date.optional(),
  sort:z.enum(['recent','oldest','follow_up']).optional(),
});
export const triageInput=z.strictObject({
  expectedVersion:revision,assignedTo:nullableId,priority:intakePriority.nullable(),assessment:z.string().trim().max(2000),
  estimateMinutes:z.number().int().min(1).max(1440).nullable(),followUp:date.nullable(),
});
export const intakeTransition=z.strictObject({expectedVersion:revision,
  state:intakeStates.exclude(['scheduled','cancelled']),reason:z.string().trim().min(1).max(1000)});
export const intakeActivity=z.strictObject({
  kind:z.enum(['note','contact']),channel:serviceChannels.exclude(['website']).nullable(),outcome:z.string().trim().max(120),
  note:z.string().trim().min(1).max(2000),occurredAt:z.iso.datetime().optional(),
}).refine(value=>(value.kind==='contact')===Boolean(value.channel),{path:['channel']});
export const intakeEntry=z.object({
  id:canonicalId,reference:text,createdAt:z.iso.datetime(),updatedAt:z.iso.datetime(),version:revision,
  client:text,manufacturer:text,model:text,vehicleYear:nullable,vehicleType:text,description:text,category:text,
  location:nullable,locationId:nullableId,assignedTo:nullableId,assignee:nullable,source:serviceChannels.nullable(),
  priority:intakePriority.nullable(),state:intakeStates,scheduledAt:date.nullable(),followUp:date.nullable(),
  estimateMinutes:z.number().int().nullable(),orderId:nullableId,appointmentReference:nullable,
});
export const intakeDetail=intakeEntry.extend({phone:nullable,email:nullable,assessment:nullable,customerNotes:nullable,customerId:nullableId,
  configuration:nullable,preferredDate:z.iso.date(),alternativeDate:z.iso.date().nullable(),flexibleDate:z.boolean(),attachments:z.array(serviceAttachment)});
export const intakeSummary=z.object({new:z.number(),assessment:z.number(),waiting:z.number(),ready:z.number(),scheduled:z.number()});
export const intakeActivityRow=z.object({id:canonicalId,kind:text,channel:nullable,outcome:nullable,note:text,actor:nullable,occurredAt:z.iso.datetime()});
const serial=z.string().trim().max(120);
export const receptionInput=z.strictObject({
  expectedVersion:revision,outcome:z.enum(['arrived','no_show']),mileage:z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/).nullable(),
  readingUnit:z.enum(['km','h']).nullable(),registration:z.string().trim().max(40),serial,issue:note,condition:note,reason:note,
}).refine(value=>Boolean(value.mileage)===Boolean(value.readingUnit)&&(value.outcome!=='no_show'||Boolean(value.reason)),{path:['reason']});
export const reception=z.object({
  outcome:z.enum(['arrived','no_show']),recordedAt:z.iso.datetime(),arrivedAt:z.iso.datetime().nullable(),actor:nullable,
  mileage:nullable,readingUnit:z.enum(['km','h']).nullable(),registration:nullable,serial:nullable,issue:nullable,condition:nullable,reason:nullable,
});

export const appointmentDetail=appointmentRow.extend({phone:nullable,email:nullable,reception:reception.nullable()});
