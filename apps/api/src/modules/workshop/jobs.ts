import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Patch,Post,Query,Req,UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import {canonicalId,page,pageQuery} from '../../core/commercial';
import {Database} from '../../core/database';
import {validate} from '../../core/validation';
import {commercialWrite} from '../audit/commercial-write';
import {requirePermission,SessionGuard,type SessionRequest} from '../identity/session.guard';
import {snapshotCompletedJob} from './history-snapshot';
import {lockWorkshop,workshopUniverse} from './planning';
import {assertWorkshopQualification} from './team-eligibility';
import * as c from './jobs-contract';

type Staff=SessionRequest['staff'];
export function jobAccess(staff:Staff,write=false) {
  requirePermission(staff,'locations.all');requirePermission(staff,write?'workshop.appointments.manage':'workshop.appointments.read');
}
export const jobReference=`'OL-'||lpad(o.reference_number::text,greatest(6,length(o.reference_number::text)),'0')`;
const view=`SELECT o.id,o.appointment_id AS "appointmentId",${jobReference} AS reference,o.location_id AS "locationId",l.name AS location,
  o.technician_id AS "technicianId",a.display_name AS technician,s.manufacturer,s.model,r.contact_name AS client,o.summary,
  coalesce(o.workflow_stage,o.status) AS stage,o.revision,w.arrived_at AS "arrivedAt",to_char(o.expected_on,'YYYY-MM-DD') AS "expectedOn",
  o.created_at AS "createdAt",o.handed_over_at AS "deliveredAt",o.diagnosis,o.quality_note AS "qualityNote",o.quality_passed AS "qualityPassed",
  o.handover_note AS "handoverNote",${workshopUniverse} AS universe,
  (SELECT count(*)::int FROM stock_reservations s WHERE s.workshop_order_id=o.id AND s.status='held' AND s.expires_at>clock_timestamp()) AS reserved,
  (SELECT count(*)::int FROM workshop_estimates e WHERE e.order_id=o.id AND e.status='accepted') AS accepted,
  w.registration,w.vehicle_serial AS serial
  FROM workshop_orders o JOIN service_requests s ON s.request_id=o.appointment_id JOIN requests r ON r.id=s.request_id
  JOIN business_locations l ON l.id=o.location_id LEFT JOIN staff_accounts a ON a.id=o.technician_id
  LEFT JOIN workshop_receptions w ON w.appointment_id=o.appointment_id`;
const parse=(value:unknown)=>validate(canonicalId,value);

@Controller('v1/staff/workshop/jobs')
@UseGuards(SessionGuard)
export class WorkshopJobsController {
  constructor(private readonly db:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    jobAccess(staff);
    const q=validate(c.jobFilters,raw);
    const {rows:[result]}=await this.db.pool.query(`WITH base AS MATERIALIZED(${view}),filtered AS (SELECT * FROM base
      WHERE ($1::uuid IS NULL OR "locationId"=$1) AND ($2::uuid IS NULL OR "technicianId"=$2) AND ($3::text IS NULL OR stage=$3)
      AND ($4::text IS NULL OR universe=$4) AND ($5::text IS NULL OR strpos(lower(concat_ws(' ',reference,client,manufacturer,model,summary,registration,serial)),lower($5))>0)
      AND (NOT $6 OR (stage NOT IN ('completed','delivered','cancelled','handover') AND
        ("technicianId" IS NULL OR "expectedOn"<to_char((clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date,'YYYY-MM-DD')
          OR stage IN ('awaiting_parts','awaiting_approval'))))),
      records AS (SELECT * FROM filtered ORDER BY "createdAt" DESC,id LIMIT $7 OFFSET $8)
      SELECT (SELECT count(*)::int FROM filtered) AS total,
        coalesce((SELECT jsonb_agg(to_jsonb(records)-'serial'-'registration' ORDER BY "createdAt" DESC,id) FROM records),'[]') AS items,
        (SELECT jsonb_build_object('open',count(*) FILTER(WHERE stage IN ('open','diagnosis')),
          'working',count(*) FILTER(WHERE stage IN ('in_progress','quality')),'waiting',count(*) FILTER(WHERE stage IN ('awaiting_parts','awaiting_approval')),
          'handover',count(*) FILTER(WHERE stage='handover'),'completed',count(*) FILTER(WHERE stage IN ('completed','delivered'))) FROM base) AS summary`,
    [q.locationId??null,q.technicianId??null,q.stage??null,q.universe??null,q.q??null,q.attention==='yes',q.limit,q.offset]);
    return {...result,limit:q.limit,offset:q.offset,hasMore:q.offset+q.limit<result.total};
  }

  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    jobAccess(staff);
    const {rows:[result]}=await this.db.pool.query(view+' WHERE o.id=$1',[parse(raw)]);
    if (!result) throw new NotFoundException();
    const {serial,registration,...data}=result;void serial;void registration;
    return data;
  }

  @Patch(':id')
  update(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    jobAccess(staff,true);
    const id=parse(rawId),input=validate(c.jobUpdate,raw);
    return commercialWrite(this.db,staff.id,'workshop.job.update',id,async db=>{
      const job=await lockJob(db,id,input.expectedRevision);
      editable(job);
      if (input.technicianId) await technician(db,job.location_id,input.technicianId,job.category_id);
      await db.query(`UPDATE workshop_orders SET summary=$2,technician_id=$3,diagnosis=$4,expected_on=$5,
        workflow_stage=coalesce(workflow_stage,status) WHERE id=$1`,[id,input.summary,input.technicianId,input.diagnosis,input.expectedOn]);
      return touch(db,id);
    });
  }

  @Patch(':id/stage')
  move(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    jobAccess(staff,true);
    const id=parse(rawId),input=validate(c.jobMove,raw);
    return commercialWrite(this.db,staff.id,'workshop.job.'+input.stage,id,async db=>{
      const job=await lockJob(db,id,input.expectedRevision),stage=job.workflow_stage??job.status;
      const allowed:Record<string,string[]>={
        open:['diagnosis','awaiting_approval','awaiting_parts','in_progress','cancelled'],
        diagnosis:['awaiting_approval','awaiting_parts','in_progress','cancelled'],
        awaiting_approval:['diagnosis','in_progress','awaiting_parts','cancelled'],
        awaiting_parts:['diagnosis','in_progress','awaiting_approval','cancelled'],
        in_progress:['quality','awaiting_parts','awaiting_approval','cancelled'],
        quality:['in_progress','handover'],handover:['delivered'],
      };
      if (!allowed[stage]?.includes(input.stage)) throw new ConflictException('Invalid workshop transition');
      if (['awaiting_approval','awaiting_parts','cancelled','delivered'].includes(input.stage)&&!input.note)
        throw new BadRequestException('Record the reason or handover reference');
      if (['quality','handover','delivered','cancelled'].includes(input.stage)&&await running(db,id))
        throw new ConflictException('Stop active labour timers first');
      if (input.stage==='quality'&&(await db.query("SELECT 1 FROM workshop_job_operations WHERE order_id=$1 AND status NOT IN ('completed','cancelled') LIMIT 1",[id])).rowCount)
        throw new ConflictException('Finish or cancel the remaining work operations');
      if (input.stage==='handover'&&job.quality_passed!==true) throw new ConflictException('Passing quality control required');
      if (['delivered','cancelled'].includes(input.stage)&&(await db.query(`SELECT 1 FROM stock_reservations WHERE workshop_order_id=$1
        AND status='held' AND expires_at>clock_timestamp() LIMIT 1`,[id])).rowCount)
        throw new ConflictException('Settle held consumables first');
      if (input.stage==='delivered'&&!(await db.query("SELECT 1 FROM workshop_receptions WHERE appointment_id=$1 AND outcome='arrived'",[job.appointment_id])).rowCount)
        throw new ConflictException('Record vehicle reception before handover');
      if (stage==='awaiting_approval'&&input.stage==='in_progress'&&!(await db.query(`SELECT 1 FROM workshop_estimates e WHERE order_id=$1
        AND status='accepted' AND NOT EXISTS(SELECT 1 FROM workshop_estimates n WHERE n.reference_number=e.reference_number AND n.version_number>e.version_number)`,[id])).rowCount)
        throw new ConflictException('Record approval for the current quotation first');
      await db.query(`UPDATE workshop_orders SET workflow_stage=$2,status=CASE
          WHEN $2='delivered' THEN 'completed' WHEN $2='cancelled' THEN 'cancelled'
          WHEN $2 IN ('in_progress','quality','handover') THEN 'in_progress' ELSE status END,
        quality_passed=CASE WHEN $2='in_progress' THEN NULL ELSE quality_passed END,
        handed_over_at=CASE WHEN $2='delivered' THEN clock_timestamp() ELSE handed_over_at END,
        handover_note=CASE WHEN $2='delivered' THEN $3 ELSE handover_note END,
        finished_at=CASE WHEN $2 IN ('delivered','cancelled') THEN clock_timestamp() ELSE finished_at END WHERE id=$1`,[id,input.stage,input.note]);
      if (input.stage==='delivered') await snapshotCompletedJob(db,id,staff.id);
      return touch(db,id);
    });
  }

  @Patch(':id/quality')
  quality(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    jobAccess(staff,true);
    const id=parse(rawId),input=validate(c.jobQuality,raw);
    return commercialWrite(this.db,staff.id,'workshop.job.quality_review',id,async db=>{
      const job=await lockJob(db,id,input.expectedRevision);
      if (job.workflow_stage!=='quality') throw new ConflictException('The job has not reached quality control');
      await db.query('UPDATE workshop_orders SET quality_passed=$2,quality_note=$3,quality_at=clock_timestamp() WHERE id=$1',[id,input.passed,input.note]);
      return touch(db,id);
    });
  }

  @Get(':id/operations')
  async operations(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    jobAccess(staff);
    const id=parse(raw),f=validate(pageQuery,query);
    const {rows}=await this.db.pool.query(`SELECT j.id,j.label,j.notes,j.planned_minutes AS "plannedMinutes",j.technician_id AS "technicianId",
      a.display_name AS technician,j.status,j.revision,t."actualMinutes",t.running FROM workshop_job_operations j
      LEFT JOIN staff_accounts a ON a.id=j.technician_id
      CROSS JOIN LATERAL (SELECT coalesce(sum(coalesce(manual_minutes,floor(extract(epoch FROM (stopped_at-started_at))/60))),0)::int AS "actualMinutes",
        (count(*) FILTER(WHERE started_at IS NOT NULL AND stopped_at IS NULL)>0) AS running FROM workshop_job_time WHERE operation_id=j.id) t
      WHERE j.order_id=$1 ORDER BY j.label,j.id LIMIT $2 OFFSET $3`,[id,f.limit+1,f.offset]);
    return page(rows,f);
  }

  @Post(':id/operations')
  operation(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=parse(raw),data=validate(c.jobOperation,body),operationId=data.id??randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.job.operation',id,async db=>{
      const job=await lockJob(db,id,data.expectedRevision);
      editable(job);
      if (['quality','handover'].includes(job.workflow_stage)) throw new ConflictException('Return the job to work before changing operations');
      if (data.technicianId) await technician(db,job.location_id,data.technicianId,job.category_id);
      if (data.id) {
        if (['completed','cancelled'].includes(data.status)&&await running(db,id,data.id)) throw new ConflictException('Stop the active timer');
        const update=await db.query(`UPDATE workshop_job_operations SET label=$3,notes=$4,planned_minutes=$5,technician_id=$6,status=$7,revision=revision+1
          WHERE id=$1 AND order_id=$2`,[data.id,id,data.label,data.notes,data.plannedMinutes,data.technicianId,data.status]);
        if (!update.rowCount) throw new NotFoundException();
      } else await db.query(`INSERT INTO workshop_job_operations(id,order_id,label,notes,planned_minutes,technician_id,status)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[operationId,id,data.label,data.notes,data.plannedMinutes,data.technicianId,data.status]);
      await manage(db,id);
      return touch(db,id);
    });
  }

  @Post(':id/time')
  time(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=parse(raw),data=validate(c.jobTime,body);
    return commercialWrite(this.db,staff.id,'workshop.job.timer.'+data.action,id,async db=>{
      const job=await lockJob(db,id);
      editable(job);
      const {rows:[operation]}=await db.query('SELECT * FROM workshop_job_operations WHERE id=$1 AND order_id=$2 FOR UPDATE',[data.operationId,id]);
      if (!operation||operation.status==='cancelled') throw new NotFoundException();
      if (data.action==='stop') {
        if (!(await db.query(`UPDATE workshop_job_time SET stopped_at=clock_timestamp() WHERE operation_id=$1 AND technician_id=$2
          AND started_at IS NOT NULL AND stopped_at IS NULL`,[data.operationId,staff.id])).rowCount) throw new ConflictException('No active timer for this operator');
      } else if (data.action==='start') {
        await technician(db,job.location_id,staff.id,job.category_id);
        if (operation.status==='completed') throw new ConflictException('Operation already completed');
        await db.query('INSERT INTO workshop_job_time(id,operation_id,technician_id,actor_id,started_at) VALUES($1,$2,$3,$3,clock_timestamp())',
          [randomUUID(),data.operationId,staff.id]);
        await db.query("UPDATE workshop_job_operations SET status='in_progress',revision=revision+1 WHERE id=$1",[data.operationId]);
      } else {
        const member=operation.technician_id??staff.id;
        await technician(db,job.location_id,member,job.category_id);
        if (!data.minutes||!data.note) throw new BadRequestException('Add minutes and the source of the manual entry');
        await db.query(`INSERT INTO workshop_job_time(id,operation_id,technician_id,actor_id,manual_minutes,note)
          VALUES($1,$2,$3,$4,$5,$6)`,[randomUUID(),data.operationId,member,staff.id,data.minutes,data.note]);
      }
      await manage(db,id);
      return touch(db,id);
    });
  }

  @Get(':id/audit')
  async audit(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    jobAccess(staff);requirePermission(staff,'staff.audit.read');
    const id=parse(raw),f=validate(pageQuery,query);
    const {rows}=await this.db.pool.query(`SELECT a.id,a.action,s.display_name AS actor,a.recorded_at AS "recordedAt",a.change_summary AS changes
      FROM audit_events a LEFT JOIN staff_accounts s ON s.id=a.actor_id WHERE a.resource_id=$1 ORDER BY a.recorded_at DESC,a.id LIMIT $2 OFFSET $3`,
    [id,f.limit+1,f.offset]);
    return page(rows,f);
  }
}
export async function lockJob(db:PoolClient,id:string,expected?:number) {
  const {rows:[job]}=await db.query(`SELECT o.*,s.category_id FROM workshop_orders o JOIN service_requests s ON s.request_id=o.appointment_id
    WHERE o.id=$1 FOR UPDATE OF o`,[id]);
  if (!job) throw new NotFoundException();
  if (expected!==undefined&&job.revision!==expected) throw new ConflictException('Workshop order revision changed');
  return job;
}
function editable(job:{status:string}) {
  if (!['open','in_progress'].includes(job.status)) throw new ConflictException('Workshop order is closed');
}
async function touch(db:PoolClient,id:string) {
  const {rows:[updated]}=await db.query('UPDATE workshop_orders SET revision=revision+1 WHERE id=$1 RETURNING id,revision',[id]);
  return updated;
}
function manage(db:PoolClient,id:string) {
  return db.query('UPDATE workshop_orders SET workflow_stage=coalesce(workflow_stage,status) WHERE id=$1',[id]);
}
async function technician(db:PoolClient,location:string,staff:string,category:string) {
  await lockWorkshop(db,location,staff);
  await assertWorkshopQualification(db,location,category,staff);
  if (!(await db.query(`SELECT 1 FROM workshop_team_assignments t JOIN staff_accounts s ON s.id=t.staff_id
    WHERE t.location_id=$1 AND t.staff_id=$2 AND t.active AND s.active`,[location,staff])).rowCount)
    throw new ConflictException('Active workshop technician required');
}
async function running(db:PoolClient,id:string,operation?:string) {
  return Boolean((await db.query(`SELECT 1 FROM workshop_job_time t JOIN workshop_job_operations o ON o.id=t.operation_id
    WHERE o.order_id=$1 AND ($2::uuid IS NULL OR o.id=$2) AND t.started_at IS NOT NULL AND t.stopped_at IS NULL LIMIT 1`,
  [id,operation??null])).rowCount);
}
