import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Patch,Post,Query,Req,Res,UseGuards } from '@nestjs/common';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { storage } from '../catalogue/product-storage';
import { intakeReference } from './public-service.repository';
import type { PoolClient } from 'pg';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import { RequestsRepository } from '../requests/requests.repository';
import { createWorkshopIntake,workshopUniverse } from './planning';
import * as c from './planning-contract';

type Staff=SessionRequest['staff'];
function access(staff:Staff,write=false) {
  requirePermission(staff,write?'workshop.appointments.manage':'workshop.appointments.read');
  requirePermission(staff,'locations.all');
}
const schedule=`CASE WHEN r.status='cancelled' THEN 'cancelled'
  WHEN s.triage_status IN ('closed','rejected') THEN s.triage_status WHEN r.status='completed' THEN 'closed'
  WHEN p.active OR (s.appointment_reference IS NOT NULL AND s.confirmed_date IS NOT NULL) THEN 'scheduled'
  ELSE coalesce(s.triage_status,'new') END`;
const sql=`FROM requests r JOIN service_requests s ON s.request_id=r.id
  LEFT JOIN workshop_appointment_plans p ON p.appointment_id=r.id
  LEFT JOIN workshop_orders o ON o.appointment_id=r.id LEFT JOIN staff_accounts sa ON sa.id=s.assigned_to
  LEFT JOIN LATERAL (SELECT l.name,l.id FROM business_locations l WHERE l.id=p.location_id OR
    (p.location_id IS NULL AND (l.id::text=s.workshop_location_id OR l.slug=s.workshop_location_id))
    ORDER BY (l.id=p.location_id) DESC,l.id LIMIT 1) loc ON true`;
const pad=(col:string)=>`lpad(${col}::text,greatest(6,length(${col}::text)),'0')`;
const projection=`r.id,${intakeReference('s.intake_reference')} AS reference,r.created_at AS "createdAt",r.updated_at AS "updatedAt",
  r.version,r.contact_name AS client,s.manufacturer,s.model,s.model_year AS "vehicleYear",s.vehicle_type AS "vehicleType",
  s.description,s.category_id AS category,loc.name AS location,loc.id AS "locationId",s.assigned_to AS "assignedTo",sa.display_name AS assignee,
  s.source_channel AS source,s.priority,${schedule} AS state,to_char(coalesce(p.day,s.confirmed_date),'YYYY-MM-DD') AS "scheduledAt",
  to_char(s.follow_up_on,'YYYY-MM-DD') AS "followUp",s.estimate_minutes AS "estimateMinutes",o.id AS "orderId",
  CASE WHEN s.appointment_reference IS NOT NULL THEN 'AP-'||${pad('s.appointment_reference')} END AS "appointmentReference"`;

@Controller('v1/staff/workshop/intake')
@UseGuards(SessionGuard)
export class WorkshopIntakeController {
  constructor(private readonly db:Database,private readonly requests:RequestsRepository) {}
  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    access(staff);
    const q=validate(c.intakeFilters,raw),order=q.sort==='oldest'?'"createdAt",id':
      q.sort==='follow_up'?'"followUp" NULLS LAST,"createdAt" DESC,id':'"createdAt" DESC,id';
    const {rows:[result]}=await this.db.pool.query(`WITH scope AS MATERIALIZED (
      SELECT ${projection},${workshopUniverse} AS universe ${sql}
      WHERE ($1::date IS NULL OR (r.created_at AT TIME ZONE 'Europe/Bucharest')::date >=$1)
      AND ($2::date IS NULL OR (r.created_at AT TIME ZONE 'Europe/Bucharest')::date <=$2)),
      filtered AS (SELECT * FROM scope WHERE
        ($3::text IS NULL OR strpos(lower(concat_ws(' ',reference,client,manufacturer,model,description)),lower($3))>0)
        AND ($4::uuid IS NULL OR "locationId"=$4) AND ($5::uuid IS NULL OR "assignedTo"=$5)
        AND ($6::text IS NULL OR state=$6) AND ($7::text IS NULL OR source=$7) AND ($8::text IS NULL OR priority=$8)
        AND ($9::text IS NULL OR universe=$9)),
      results AS (SELECT * FROM filtered ORDER BY ${order} LIMIT $10 OFFSET $11)
      SELECT coalesce((SELECT jsonb_agg(to_jsonb(results) ORDER BY ${order}) FROM results),'[]') AS items,
      (SELECT count(*)::int FROM filtered) AS total,
      (SELECT jsonb_build_object('new',count(*) FILTER(WHERE state='new'),'assessment',count(*) FILTER(WHERE state='assessment'),
        'waiting',count(*) FILTER(WHERE state='waiting_customer'),'ready',count(*) FILTER(WHERE state='ready'),
        'scheduled',count(*) FILTER(WHERE state='scheduled')) FROM scope) AS summary`,
    [q.from??null,q.to??null,q.q??null,q.locationId??null,q.technicianId??null,q.state??null,q.source??null,q.priority??null,q.universe??null,q.limit,q.offset]);
    return {...result,limit:q.limit,offset:q.offset,hasMore:q.offset+q.limit<result.total};
  }
  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    access(staff);
    const {rows:[record]}=await this.db.pool.query(`SELECT ${projection},r.contact_phone AS phone,r.contact_email AS email,s.assessment,
      s.notes AS "customerNotes",s.customer_id AS "customerId",s.vehicle_version AS configuration,
      to_char(s.preferred_date,'YYYY-MM-DD') AS "preferredDate",
      to_char(s.alternative_date,'YYYY-MM-DD') AS "alternativeDate",s.flexible_date AS "flexibleDate",
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename,'mime',f.mime,'bytes',f.bytes)
        ORDER BY f.filename,f.id) FROM service_request_attachments f WHERE f.request_id=r.id),'[]') AS attachments ${sql} WHERE r.id=$1`,[validate(canonicalId,raw)]);
    if (!record) throw new NotFoundException();
    return record;
  }
  @Get(':id/attachments/:attachmentId')
  async attachment(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('attachmentId') rawAttachment:unknown,
    @Res() response:{setHeader(name:string,value:string):void;end(bytes:Uint8Array):void}) {
    access(staff);
    const {rows:[file]}=await this.db.pool.query(`SELECT filename,mime,bytes,bucket,object_key
      FROM service_request_attachments WHERE request_id=$1 AND id=$2`,
    [validate(canonicalId,raw),validate(canonicalId,rawAttachment)]);
    if (!file) throw new NotFoundException();
    const client=storage();
    try {
      const object=await client.send(new GetObjectCommand({Bucket:file.bucket,Key:file.object_key}),
        {abortSignal:AbortSignal.timeout(10000)});
      if (!object.Body || object.ContentLength!==file.bytes || object.ContentType!==file.mime) throw new NotFoundException();
      const filename=encodeURIComponent(file.filename).replace(/['()*]/g,character=>'%'+character.charCodeAt(0).toString(16));
      response.setHeader('Content-Type',file.mime);
      response.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+filename);
      response.setHeader('X-Content-Type-Options','nosniff');
      response.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");
      response.setHeader('Cache-Control','private, no-store');
      response.end(await object.Body.transformToByteArray());
    } finally {client.destroy();}
  }
  @Post()
  create(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    access(staff,true);requirePermission(staff,'customers.read');
    const input=validate(c.manualIntake,raw);
    return this.db.transaction(db=>createWorkshopIntake(db,this.requests,staff,input));
  }
  @Patch(':id')
  triage(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    access(staff,true);
    const id=validate(canonicalId,rawId),input=validate(c.triageInput,raw);
    return commercialWrite(this.db,staff.id,'workshop.intake.assessment',id,async db=>{
      const current=await lockRequest(db,id,input.expectedVersion);
      if (['closed','rejected','cancelled'].includes(current.state)) throw new ConflictException('Closed intake record');
      if (input.assignedTo && !(await db.query('SELECT 1 FROM staff_accounts WHERE id=$1 AND active',[input.assignedTo])).rowCount)
        throw new BadRequestException('Active staff account required');
      await db.query(`UPDATE service_requests SET assigned_to=$2,priority=$3,assessment=$4,estimate_minutes=$5,follow_up_on=$6
        WHERE request_id=$1`,[id,input.assignedTo,input.priority,input.assessment,input.estimateMinutes,input.followUp]);
      if (current.assessment!==input.assessment&&input.assessment)
        await recordEvent(db,staff,id,'assessment',input.assessment);
      return touch(db,id);
    });
  }
  @Patch(':id/lifecycle')
  lifecycle(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    access(staff,true);
    const id=validate(canonicalId,rawId),input=validate(c.intakeTransition,raw);
    return commercialWrite(this.db,staff.id,'workshop.intake.'+input.state,id,async db=>{
      const current=await lockRequest(db,id,input.expectedVersion);
      const transitions:Record<string,string[]>={
        new:['assessment','waiting_customer','ready','rejected','closed'],assessment:['waiting_customer','ready','closed','rejected'],
        waiting_customer:['assessment','ready','closed','rejected'],ready:['assessment','waiting_customer','closed','rejected'],
        scheduled:[],closed:[],rejected:[],cancelled:[],
      };
      if (!transitions[current.state]?.includes(input.state)) throw new ConflictException('Invalid intake transition');
      await db.query('UPDATE service_requests SET triage_status=$2 WHERE request_id=$1',[id,input.state]);
      await recordEvent(db,staff,id,'transition',input.reason,input.state);
      return touch(db,id);
    });
  }
  @Get(':id/activity')
  async activity(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() raw:unknown) {
    access(staff);
    const id=validate(canonicalId,rawId),f=validate(pageQuery,raw);
    await this.detail({staff} as SessionRequest,id);
    const {rows}=await this.db.pool.query(`SELECT * FROM (
      SELECT a.id::text,a.kind,a.channel,a.outcome,a.note,s.display_name AS actor,a.occurred_at AS "occurredAt"
      FROM workshop_intake_activity a JOIN staff_accounts s ON s.id=a.actor_id WHERE a.request_id=$1
      UNION ALL SELECT e.id::text,e.action,NULL,NULL,e.action,s.display_name,e.recorded_at FROM audit_events e
        LEFT JOIN staff_accounts s ON s.id=e.actor_id WHERE e.resource_id=$1::text
        AND e.action IN ('workshop.planning.intake','workshop.planning.schedule','workshop.appointment.confirm','workshop.planning.cancel','workshop.planning.arrived','workshop.planning.no_show')
      UNION ALL SELECT r.id::text,'received',NULL,NULL,'',NULL,r.created_at FROM requests r WHERE r.id=$1
      ) rows ORDER BY "occurredAt" DESC,id LIMIT $2 OFFSET $3`,[id,f.limit+1,f.offset]);
    return page(rows,f);
  }
  @Post(':id/activity')
  addActivity(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    access(staff,true);
    const id=validate(canonicalId,rawId),input=validate(c.intakeActivity,raw),event=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.intake.'+input.kind,id,async db=>{
      await lockRequest(db,id);
      if (input.occurredAt && new Date(input.occurredAt).getTime()>Date.now()) throw new BadRequestException('Contact timestamp cannot be in the future');
      await db.query(`INSERT INTO workshop_intake_activity(id,request_id,actor_id,kind,channel,outcome,note,occurred_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,coalesce($8::timestamptz,clock_timestamp()))`,
      [event,id,staff.id,input.kind,input.channel,input.outcome||null,input.note,input.occurredAt??null]);
      await touch(db,id);
      return {id:event,revision:1};
    });
  }
}
async function lockRequest(db:PoolClient,id:string,version?:number) {
  const {rows:[current]}=await db.query(`SELECT r.version,s.assessment,${schedule} AS state ${sql} WHERE r.id=$1 FOR UPDATE OF r`,[id]);
  if (!current) throw new NotFoundException();
  if (version!==undefined&&current.version!==version) throw new ConflictException('Intake revision changed');
  return current;
}
async function touch(db:PoolClient,id:string) {
  const {rows:[result]}=await db.query('UPDATE requests SET version=version+1,updated_at=clock_timestamp() WHERE id=$1 RETURNING id,version AS revision',[id]);
  return result;
}
function recordEvent(db:PoolClient,staff:Staff,id:string,kind:'assessment'|'transition',note:string,outcome?:string) {
  return db.query(`INSERT INTO workshop_intake_activity(id,request_id,actor_id,kind,outcome,note,occurred_at)
    VALUES($1,$2,$3,$4,$5,$6,clock_timestamp())`,[randomUUID(),id,staff.id,kind,outcome??null,note]);
}
