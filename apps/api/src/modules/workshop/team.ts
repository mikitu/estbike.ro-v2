import { randomUUID } from 'node:crypto';
import { ConflictException,Controller,Get,NotFoundException,Param,Patch,Post,Query,Req,Body,UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { SessionGuard,type SessionRequest } from '../identity/session.guard';
import { jobAccess } from './jobs';
import { readCapacity,lockWorkshop } from './planning';
import { assertDeactivation,assertFutureCertifications,lockQualifications } from './team-eligibility';
import * as contract from './team-contract';

const id=(raw:unknown)=>validate(canonicalId,raw);
const today="(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date";
const memberBase=`FROM workshop_team_assignments t JOIN staff_accounts s ON s.id=t.staff_id
  JOIN business_locations l ON l.id=t.location_id LEFT JOIN workshop_technical_profiles p ON p.staff_id=t.staff_id`;
const membership=`(t.active AND s.active AND l.active)`;
const skills=`SELECT c.id,c.name,c.category,c.universe,c.manufacturer_id AS "manufacturerId",m.name AS manufacturer,
    a.active,a.verified_at AS "verifiedAt",v.display_name AS "verifiedBy",a.note
  FROM workshop_competency_assignments a JOIN workshop_competencies c ON c.id=a.competency_id
  LEFT JOIN manufacturers m ON m.id=c.manufacturer_id LEFT JOIN staff_accounts v ON v.id=a.verified_by
  WHERE a.staff_id=t.staff_id AND a.active`;
const certificates=(canReadFiles:boolean)=>`SELECT c.id,c.title,c.issuer,c.reference,c.manufacturer_id AS "manufacturerId",m.name AS manufacturer,
    to_char(c.issued_on,'YYYY-MM-DD') AS "issuedOn",to_char(c.expires_on,'YYYY-MM-DD') AS "expiresOn",c.indefinite,c.active,
    c.verified_at AS "verifiedAt",v.display_name AS "verifiedBy",c.notes,c.revision,
    CASE WHEN c.expires_on<${today} THEN 'expired' WHEN c.verified_at IS NULL THEN 'unknown'
      WHEN c.expires_on<=${today}+30 THEN 'expiring' WHEN c.expires_on IS NOT NULL THEN 'valid'
      WHEN c.indefinite THEN 'indefinite' ELSE 'unknown' END AS status,
    ${canReadFiles?`coalesce((SELECT jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename) ORDER BY f.created_at,f.id)
      FROM workshop_certification_files f WHERE f.certification_id=c.id AND f.object_key IS NOT NULL),'[]')`:"'[]'::jsonb"} AS evidence
  FROM workshop_certifications c LEFT JOIN manufacturers m ON m.id=c.manufacturer_id
  LEFT JOIN staff_accounts v ON v.id=c.verified_by WHERE c.staff_id=t.staff_id AND c.active`;

@Controller('v1/staff/workshop/technical-team')
@UseGuards(SessionGuard)
export class WorkshopTeamController {
  constructor(private readonly db:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    jobAccess(staff);
    const q=validate(contract.teamFilter,raw);
    const order=q.sort==='workload'?'orders DESC,name':q.sort==='role'?'role NULLS LAST,name':'name';
    const {rows:[result]}=await this.db.pool.query(`WITH dates AS(
        SELECT coalesce($11::date,${today}) AS day,date_trunc('week',coalesce($11::date,${today}))::date AS first
      ), base AS MATERIALIZED (
        SELECT t.staff_id AS "staffId",t.location_id AS "locationId",s.display_name AS name,l.name AS location,t.revision,p.role_name AS role,
          coalesce(p.universes,'{}') AS universes,${membership} AS active,capacity.available,capacity.allocated,work.orders,
          CASE WHEN NOT ${membership} THEN 'off' WHEN h.id IS NULL OR loc_hour.id IS NULL THEN 'unknown'
            WHEN capacity.available>capacity.allocated THEN 'available' WHEN capacity.allocated>0 THEN 'allocated' ELSE 'off' END AS availability,
          coalesce((SELECT jsonb_agg(a ORDER BY a.name,a.id) FROM (${skills}) a),'[]') AS competencies,
          coalesce((SELECT jsonb_agg(c ORDER BY c.title,c.id) FROM (${certificates(staff.permissions.includes('workshop.appointments.manage'))}) c),'[]') AS certifications
        ${memberBase} CROSS JOIN dates d
        LEFT JOIN LATERAL workshop_hours_on(t.location_id,t.staff_id,NULL,d.day) h ON true
        LEFT JOIN LATERAL workshop_hours_on(t.location_id,NULL,NULL,d.day) loc_hour ON true
        CROSS JOIN LATERAL (SELECT CASE WHEN h.id IS NOT NULL AND loc_hour.id IS NOT NULL THEN count(*)::int END AS available,
          (count(*) FILTER (WHERE c.allocated))::int AS allocated FROM workshop_staff_capacity(t.location_id,t.staff_id,d.day) c) capacity
        CROSS JOIN LATERAL (SELECT count(*)::int AS orders FROM workshop_orders o WHERE o.location_id=t.location_id
          AND o.status IN ('open','in_progress') AND (o.technician_id=t.staff_id OR EXISTS(SELECT 1 FROM workshop_job_operations op
            WHERE op.order_id=o.id AND op.technician_id=t.staff_id AND op.status IN ('pending','in_progress')))) work
        WHERE NOT l.is_demo AND ($1::uuid IS NULL OR l.id=$1)
      ), filtered AS MATERIALIZED (
        SELECT * FROM base b WHERE ($2::text IS NULL OR b.role=$2) AND ($3::text IS NULL OR $3=ANY(b.universes))
          AND ($4::uuid IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(b.competencies) a WHERE a->>'id'=$4::text))
          AND ($5::text IS NULL OR EXISTS(SELECT 1 FROM jsonb_array_elements(b.certifications) c WHERE c->>'status'=$5))
          AND ($6::text IS NULL OR b.active=($6='active')) AND ($7::text IS NULL OR b.availability=$7)
          AND ($8::text IS NULL OR (b.orders>0)=($8='yes'))
          AND ($9::text IS NULL OR strpos(lower(concat_ws(' ',b.name,b.role,b.location)),lower($9))>0
            OR EXISTS(SELECT 1 FROM jsonb_array_elements(b.competencies) a WHERE strpos(lower(concat_ws(' ',a->>'name',a->>'manufacturer')),lower($9))>0)
            OR EXISTS(SELECT 1 FROM jsonb_array_elements(b.certifications) c WHERE strpos(lower(concat_ws(' ',c->>'title',c->>'reference',c->>'manufacturer')),lower($9))>0))
                ), page_rows AS(SELECT * FROM filtered ORDER BY ${order},"staffId","locationId" LIMIT $10 OFFSET $12),
      scheduled_days AS (SELECT b."staffId",b."locationId",f.day::date AS day FROM base b CROSS JOIN dates d
        CROSS JOIN LATERAL generate_series(d.first::timestamp,d.first+6,interval '1 day') f(day)
        CROSS JOIN LATERAL workshop_hours_on(b."locationId",b."staffId",NULL,f.day::date) h
        CROSS JOIN LATERAL workshop_hours_on(b."locationId",NULL,NULL,f.day::date) loc WHERE b.active),
      available_slots AS(SELECT DISTINCT b."staffId",b.day,c.minute FROM scheduled_days b
        CROSS JOIN LATERAL workshop_staff_capacity(b."locationId",b."staffId",b.day) c)
      SELECT coalesce((SELECT jsonb_agg(item ORDER BY ${order},"staffId","locationId") FROM page_rows item),'[]') AS items,
        (SELECT count(*)::int FROM filtered) AS total,
        (SELECT jsonb_build_object('members',count(DISTINCT b."staffId"),'active',count(DISTINCT b."staffId") FILTER(WHERE b.active),
          'available',count(DISTINCT b."staffId") FILTER(WHERE b.availability='available'),
          'orders',(SELECT count(*) FROM workshop_orders o JOIN business_locations loc ON loc.id=o.location_id
            WHERE o.status='in_progress' AND NOT loc.is_demo AND ($1::uuid IS NULL OR o.location_id=$1)),
          'minutes',CASE WHEN NOT EXISTS(SELECT 1 FROM scheduled_days) THEN NULL ELSE (SELECT count(*) FROM available_slots) END,
          'from',d.first,'to',d.first+6,'day',d.day) FROM dates d LEFT JOIN base b ON true GROUP BY d.first,d.day) AS summary`,
    [q.locationId??null,q.role??null,q.universe??null,q.competencyId??null,q.certification??null,q.active??null,q.availability??null,
      q.assigned??null,q.q??null,q.limit,q.day??null,q.offset]);
    return {...result,offset:q.offset,limit:q.limit,hasMore:q.offset+q.limit<result.total};
  }

  @Get('options')
  async options(@Req() {staff}:SessionRequest) {
    jobAccess(staff);
    const canWrite=staff.permissions.includes('workshop.appointments.manage');
    const {rows:[result]}=await this.db.pool.query(`SELECT
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',l.id,'name',l.name) ORDER BY l.name,l.id) FROM business_locations l
        WHERE l.active AND NOT l.is_demo AND l.capabilities @> '["workshop"]'),'[]') AS locations,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',a.display_name) ORDER BY a.display_name,a.id)
        FROM staff_accounts a WHERE a.active AND $1),'[]') AS staff,
      coalesce((SELECT jsonb_agg(k ORDER BY k.name,k.id) FROM
        (SELECT c.id,c.name,c.category,c.universe,c.manufacturer_id AS "manufacturerId",m.name AS manufacturer
        FROM workshop_competencies c LEFT JOIN manufacturers m ON m.id=c.manufacturer_id) k),'[]') AS competencies,
      coalesce((SELECT jsonb_agg(role ORDER BY role) FROM (SELECT DISTINCT role_name AS role FROM workshop_technical_profiles) p),'[]') AS roles,
      coalesce((SELECT jsonb_agg(jsonb_build_object('locationId',location_id,'category',service_category,'competencyId',competency_id))
        FROM workshop_scheduling_requirements),'[]') AS requirements,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'locationId',r.location_id,'category',r.service_category,
        'manufacturerId',r.manufacturer_id,'manufacturer',m.name,'title',r.title) ORDER BY m.name,r.title,r.id)
        FROM workshop_service_certification_requirements r JOIN manufacturers m ON m.id=r.manufacturer_id),'[]') AS "certificationRequirements"`,[canWrite]);
    return result;
  }

  @Get('member/:id')
  async member(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query('locationId') where:unknown) {
    jobAccess(staff);
    const {rows:[item]}=await this.db.pool.query(`SELECT t.staff_id AS "staffId",t.location_id AS "locationId",s.display_name AS name,
      l.name AS location,${membership} AS active,t.revision,p.role_name AS role,coalesce(p.universes,'{}') AS universes,
      coalesce((SELECT jsonb_agg(a ORDER BY a.name,a.id) FROM (${skills}) a),'[]') AS competencies,
      coalesce((SELECT jsonb_agg(c ORDER BY c.title,c.id) FROM (${certificates(staff.permissions.includes('workshop.appointments.manage'))}) c),'[]') AS certifications,
      0 AS orders,NULL AS available,0 AS allocated,'unknown' AS availability
      ${memberBase} WHERE t.staff_id=$1 AND t.location_id=$2 AND NOT l.is_demo`,[id(raw),id(where)]);
    if (!item) throw new NotFoundException();
    return item;
  }

  @Post('member')
  profile(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    jobAccess(staff,true);
    const input=validate(contract.teamProfile,raw);
    return commercialWrite(this.db,staff.id,'workshop.technical.profile',input.staffId,async db=>{
      await lockWorkshop(db,input.locationId,input.staffId);
      if (!(await db.query(`SELECT 1 FROM business_locations WHERE id=$1 AND active AND NOT is_demo
        AND capabilities @> '["workshop"]'`,[input.locationId])).rowCount) throw new NotFoundException('Workshop location not found');
      await assertStaff(db,input.staffId,input.active);
      const {rows:[current]}=await db.query('SELECT revision FROM workshop_team_assignments WHERE staff_id=$1 AND location_id=$2 FOR UPDATE',
      [input.staffId,input.locationId]);
      if ((current?.revision??null)!==input.expectedRevision) throw new ConflictException('Team assignment revision changed');
      if (!input.active) await assertDeactivation(db,input.staffId,input.locationId);
      const {rows:[updated]}=await db.query(`INSERT INTO workshop_team_assignments(staff_id,location_id,active) VALUES($1,$2,$3)
        ON CONFLICT(location_id,staff_id) DO UPDATE SET active=excluded.active,revision=workshop_team_assignments.revision+1 RETURNING revision`,
      [input.staffId,input.locationId,input.active]);
      await db.query(`INSERT INTO workshop_technical_profiles(staff_id,role_name,universes) VALUES($1,$2,$3)
        ON CONFLICT(staff_id) DO UPDATE SET role_name=excluded.role_name,universes=excluded.universes,
        updated_at=clock_timestamp(),revision=workshop_technical_profiles.revision+1`,[input.staffId,input.role,input.universes]);
      await db.query('UPDATE workshop_team_assignments SET revision=revision+1 WHERE staff_id=$1 AND location_id<>$2',
        [input.staffId,input.locationId]);
      return {id:input.staffId,revision:updated.revision};
    });
  }

  @Post('competencies')
  competency(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    jobAccess(staff,true);
    const input=validate(contract.competencyInput,raw),key=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.technical.competency.create',key,async db=>{
      await db.query(`INSERT INTO workshop_competencies(id,name,category,universe,manufacturer_id) VALUES($1,$2,$3,$4,$5)`,
        [key,input.name,input.category,input.universe,input.manufacturerId]);
      return {id:key,revision:1};
    });
  }

  @Patch('member/:id/competency')
  assignment(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    jobAccess(staff,true);
    const key=id(raw),input=validate(contract.competencyAssignment,payload);
    return commercialWrite(this.db,staff.id,'workshop.technical.competency.assign',key,async db=>{
      await assertMember(db,key);
      await db.query("SELECT pg_advisory_xact_lock(hashtext(current_schema()),hashtext('workshop/technician/'||$1))",[key]);
      await lockQualifications(db);
      if (!input.verified&&(await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
        JOIN service_requests s ON s.request_id=p.appointment_id JOIN workshop_scheduling_requirements req
        ON req.location_id=p.location_id AND req.service_category=s.category_id
        WHERE p.technician_id=$1 AND req.competency_id=$2 AND p.active AND p.slot_end_at>clock_timestamp()
          AND r.status NOT IN ('completed','cancelled') LIMIT 1`,[key,input.competencyId])).rowCount)
        throw new ConflictException('Review future appointments before removing this qualification');
      await db.query(`INSERT INTO workshop_competency_assignments(staff_id,competency_id,active,verified_by,verified_at,note)
        VALUES($1,$2,$3,$4,CASE WHEN $4::uuid IS NOT NULL THEN clock_timestamp() END,$5)
        ON CONFLICT(staff_id,competency_id) DO UPDATE SET active=excluded.active,verified_by=excluded.verified_by,
        verified_at=excluded.verified_at,note=excluded.note`,[key,input.competencyId,input.active,input.verified?staff.id:null,input.note]);
      const {rows:[r]}=await db.query('SELECT coalesce(max(revision),1) AS revision FROM workshop_team_assignments WHERE staff_id=$1',[key]);
      return {id:key,revision:r.revision};
    });
  }

  @Post('member/:id/certifications')
  certification(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    jobAccess(staff,true);
    const key=id(raw),input=validate(contract.certificationInput,payload),record=input.id??randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.technical.certification',record,async db=>{
      await assertMember(db,key);
      await db.query("SELECT pg_advisory_xact_lock(hashtext(current_schema()),hashtext('workshop/technician/'||$1))",[key]);
      await lockQualifications(db);
      const values=[record,key,input.title,input.issuer,input.manufacturerId,input.reference,input.issuedOn,input.expiresOn,
        input.indefinite,input.verified?staff.id:null,input.active,input.notes];
      const changed=input.id?await db.query(`UPDATE workshop_certifications SET title=$3,issuer=$4,manufacturer_id=$5,reference=$6,
        issued_on=$7,expires_on=$8,indefinite=$9,verified_by=$10,verified_at=CASE WHEN $10::uuid IS NOT NULL THEN clock_timestamp() END,
        active=$11,notes=$12,revision=revision+1 WHERE id=$1 AND staff_id=$2 AND revision=$13 RETURNING revision`,[...values,input.expectedRevision]):
        await db.query(`INSERT INTO workshop_certifications(id,staff_id,title,issuer,manufacturer_id,reference,issued_on,expires_on,
          indefinite,verified_by,active,notes,verified_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
          CASE WHEN $10::uuid IS NOT NULL THEN clock_timestamp() END) RETURNING revision`,values);
      if (!changed.rowCount) throw new ConflictException('Certification revision changed');
      await assertFutureCertifications(db,{staffId:key});
      return {id:record,revision:changed.rows[0].revision};
    });
  }

  @Post('requirements')
  requirement(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    jobAccess(staff,true);
    const input=validate(contract.serviceCompetency,payload);
    return commercialWrite(this.db,staff.id,'workshop.technical.requirement',input.locationId,async db=>{
      await lockWorkshop(db,input.locationId);
      await lockQualifications(db);
      const values=[input.locationId,input.category,input.competencyId];
      if (!(await db.query(`SELECT 1 FROM business_locations WHERE id=$1 AND active AND NOT is_demo
        AND capabilities @> '["workshop"]'`,[input.locationId])).rowCount) throw new NotFoundException();
      if (input.required) {
        if ((await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
          JOIN service_requests s ON s.request_id=p.appointment_id WHERE p.location_id=$1 AND s.category_id=$2
          AND p.active AND p.slot_end_at>clock_timestamp() AND r.status NOT IN ('completed','cancelled')
          AND NOT EXISTS(SELECT 1 FROM workshop_competency_assignments a WHERE a.staff_id=p.technician_id AND a.competency_id=$3
            AND a.active AND a.verified_at IS NOT NULL)`,values)).rowCount) throw new ConflictException('Review future appointments before adding this requirement');
        await db.query('INSERT INTO workshop_scheduling_requirements(location_id,service_category,competency_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',values);
      } else await db.query('DELETE FROM workshop_scheduling_requirements WHERE location_id=$1 AND service_category=$2 AND competency_id=$3',values);
      return {id:input.locationId,revision:1};
    });
  }

  @Post('certification-requirements')
  certificationRequirement(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    jobAccess(staff,true);
    const input=validate(contract.serviceCertification,payload);
    return commercialWrite(this.db,staff.id,'workshop.technical.certification_requirement',input.locationId,async db=>{
      await lockWorkshop(db,input.locationId);
      await lockQualifications(db);
      const values=[input.locationId,input.category,input.manufacturerId,input.title];
      if (!(await db.query(`SELECT 1 FROM business_locations WHERE id=$1 AND active AND NOT is_demo
        AND capabilities @> '["workshop"]'`,[input.locationId])).rowCount) throw new NotFoundException();
      if (input.required) {
        await db.query(`INSERT INTO workshop_service_certification_requirements(location_id,service_category,manufacturer_id,title,id)
          VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,[...values,randomUUID()]);
        await assertFutureCertifications(db,{locationId:input.locationId,category:input.category});
      } else {
        await db.query(`DELETE FROM workshop_service_certification_requirements WHERE location_id=$1 AND service_category=$2
          AND manufacturer_id=$3 AND lower(title)=lower($4)`,values);
      }
      return {id:input.locationId,revision:1};
    });
  }

  @Get('week')
  async week(@Req() request:SessionRequest,@Query() raw:unknown) {
    jobAccess(request.staff);
    const {locationId,from}=validate(z.strictObject({locationId:canonicalId,from:z.iso.date()}),raw);
    const dates=Array.from({length:7},(_,index)=>shiftDay(from,index));
    const days=await Promise.all(dates.map(day=>readCapacity(this.db,locationId,day)));
    return {from,to:dates[6],days};
  }

  @Get('workload')
  async workload(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    jobAccess(staff);
    const {locationId,from}=validate(z.strictObject({locationId:canonicalId,from:z.iso.date()}),raw),to=shiftDay(from,6);
    const {rows:[r]}=await this.db.pool.query(`WITH scoped AS (SELECT id FROM business_locations
        WHERE id=$1 AND NOT is_demo AND capabilities @> '["workshop"]'),
      members AS (SELECT a.id,a.display_name AS name FROM workshop_team_assignments t JOIN staff_accounts a ON a.id=t.staff_id
        WHERE t.location_id IN (SELECT id FROM scoped)),
      bookings AS (SELECT p.technician_id AS tech,count(*)::int AS count,sum(p.end_minute-p.begin_minute)::int AS minutes
        FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id WHERE p.location_id IN (SELECT id FROM scoped)
        AND p.active AND p.day BETWEEN $2 AND $3 AND r.status<>'cancelled' GROUP BY p.technician_id),
      orders AS (SELECT technician_id AS tech,count(*)::int AS count FROM workshop_orders
        WHERE location_id IN (SELECT id FROM scoped) AND status IN ('open','in_progress') GROUP BY technician_id),
      operations AS (SELECT op.technician_id AS tech,count(*)::int AS count,sum(op.planned_minutes)::int AS minutes
        FROM workshop_job_operations op JOIN workshop_orders o ON o.id=op.order_id WHERE o.location_id IN (SELECT id FROM scoped)
        AND o.status IN ('open','in_progress') AND op.status IN ('pending','in_progress') GROUP BY op.technician_id),
      time_log AS (SELECT time.technician_id AS tech,sum(coalesce(time.manual_minutes,
        floor(extract(epoch FROM(time.stopped_at-time.started_at))/60)))::int AS minutes FROM workshop_job_time time
        JOIN workshop_job_operations op ON op.id=time.operation_id JOIN workshop_orders o ON o.id=op.order_id
        WHERE o.location_id IN (SELECT id FROM scoped)
        AND (coalesce(time.started_at,time.recorded_at) AT TIME ZONE 'Europe/Bucharest')::date BETWEEN $2 AND $3
        AND (time.stopped_at IS NOT NULL OR time.manual_minutes IS NOT NULL) GROUP BY time.technician_id),
      people AS (SELECT id AS tech FROM members UNION SELECT NULL::uuid UNION SELECT tech FROM time_log)
      SELECT coalesce((SELECT jsonb_agg(m ORDER BY m.name,m.id) FROM members m),'[]') AS staff,
        (SELECT jsonb_agg(jsonb_build_object('staffId',p.tech,'appointments',coalesce(b.count,0),'scheduledMinutes',coalesce(b.minutes,0),
        'activeOrders',coalesce(o.count,0),'operations',coalesce(w.count,0),'expectedMinutes',coalesce(w.minutes,0),'actualMinutes',coalesce(t.minutes,0))
        ORDER BY p.tech NULLS FIRST) FROM people p LEFT JOIN bookings b ON b.tech IS NOT DISTINCT FROM p.tech
        LEFT JOIN orders o ON o.tech IS NOT DISTINCT FROM p.tech LEFT JOIN operations w ON w.tech IS NOT DISTINCT FROM p.tech
        LEFT JOIN time_log t ON t.tech=p.tech) AS items`,[locationId,from,to]);
    return {from,to,...r};
  }
}
function shiftDay(from:string,days:number) {
  return new Date(Date.parse(from)+days*86400000).toISOString().slice(0,10);
}
async function assertStaff(db:PoolClient,key:string,active:boolean) {
  if (!(await db.query('SELECT 1 FROM staff_accounts WHERE id=$1 AND (active OR NOT $2)',[key,active])).rowCount)
    throw new NotFoundException('Staff record unavailable');
}
async function assertMember(db:PoolClient,key:string) {
  if (!(await db.query('SELECT 1 FROM workshop_team_assignments WHERE staff_id=$1 LIMIT 1',[key])).rowCount) throw new NotFoundException();
}
