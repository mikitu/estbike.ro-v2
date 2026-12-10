import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,ForbiddenException,Get,NotFoundException,Param,Patch,Post,Query,Req,UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import { RequestsRepository } from '../requests/requests.repository';
import * as c from './planning-contract';
import { assertWorkshopQualification } from './team-eligibility';

type Staff=SessionRequest['staff'];
type Target={locationId:string;technicianId:string|null;resourceId:string|null};
const parse=(id:unknown)=>validate(canonicalId,id);
function access(staff:Staff,permission='workshop.appointments.read') {
  requirePermission(staff,permission);
  requirePermission(staff,'locations.all');
}
async function planningRead(database:Database,staff:Staff,locationId?:string|null) {
  requirePermission(staff,'workshop.appointments.read');
  const all=staff.permissions.includes('locations.all');
  if (!all&&locationId&&!(await database.pool.query(
    'SELECT 1 FROM staff_location_assignments WHERE staff_id=$1 AND location_id=$2',[staff.id,locationId])).rowCount)
    throw new ForbiddenException('Workshop location access required');
  return all;
}
const dayExpr='coalesce(p.day,s.confirmed_date,s.preferred_date)';
const locationSelect=`LEFT JOIN LATERAL (SELECT b.id,b.name FROM business_locations b
  WHERE b.id=p.location_id OR (p.location_id IS NULL AND (b.id::text=s.workshop_location_id OR b.slug=s.workshop_location_id))
  ORDER BY (b.id=p.location_id) DESC,b.id LIMIT 1) loc ON true`;
const projection=`r.id,CASE WHEN s.appointment_reference IS NOT NULL THEN 'AP-'||lpad(s.appointment_reference::text,greatest(6,length(s.appointment_reference::text)),'0') END AS reference,to_char(${dayExpr},'YYYY-MM-DD') AS day,p.begin_minute AS begin,p.end_minute AS end,r.version,r.status,
  s.category_id AS category,r.contact_name AS client,s.manufacturer,s.model,s.vehicle_type AS "vehicleType",
  s.model_year AS "vehicleYear",s.vehicle_version AS "vehicleVersion",s.description,coalesce(nullif(p.note,''),s.notes) AS note,
  p.technician_id AS "technicianId",a.display_name AS technician,p.resource_id AS "resourceId",b.name AS resource,
  loc.id AS "locationId",loc.name AS location,o.id AS "orderId",o.status AS "orderStatus"`;
const joins=`FROM requests r JOIN service_requests s ON s.request_id=r.id
  LEFT JOIN workshop_appointment_plans p ON p.appointment_id=r.id
  ${locationSelect}
  LEFT JOIN staff_accounts a ON a.id=p.technician_id LEFT JOIN workshop_planning_resources b ON b.id=p.resource_id
  LEFT JOIN workshop_orders o ON o.appointment_id=s.request_id`;

@Controller('v1/staff/workshop/planning')
@UseGuards(SessionGuard)
export class WorkshopPlanningController {
  constructor(private readonly db:Database,private readonly requests:RequestsRepository) {}

  @Get()
  async calendar(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    const q=validate(c.calendarFilters,raw);
    const all=await planningRead(this.db,staff,q.locationId);
    const where=`WHERE ${dayExpr} BETWEEN $1::date AND $2::date
      AND ($3::uuid IS NULL OR loc.id=$3) AND ($4::uuid IS NULL OR p.technician_id=$4)
      AND ($5::uuid IS NULL OR p.resource_id=$5) AND ($6::text IS NULL OR s.category_id=$6)
      AND ($7::text IS NULL OR r.status=$7)
      AND ($8::text IS NULL OR strpos(lower(concat_ws(' ',r.contact_name,s.manufacturer,s.model,o.id::text,s.category_id,
        CASE WHEN s.appointment_reference IS NOT NULL THEN 'AP-'||lpad(s.appointment_reference::text,greatest(6,length(s.appointment_reference::text)),'0') END)),lower($8))>0)
      AND ($11::text IS NULL OR (s.appointment_reference IS NOT NULL AND ($11<>'unassigned' OR p.appointment_id IS NULL OR p.technician_id IS NULL)))
      AND ($12::text IS NULL OR ${workshopUniverse}=$12)
      AND ($13 OR EXISTS(SELECT 1 FROM staff_location_assignments a WHERE a.staff_id=$14 AND a.location_id=loc.id))`;
    const direction=q.sort==='desc'?'DESC':'ASC';
    const {rows:[result]}=await this.db.pool.query(`WITH filtered AS MATERIALIZED(SELECT ${projection} ${joins} ${where}), rows AS (
      SELECT * FROM filtered ORDER BY day ${direction},begin ${direction} NULLS LAST,id LIMIT $9 OFFSET $10)
      SELECT coalesce((SELECT jsonb_agg(to_jsonb(rows) ORDER BY day ${direction},begin ${direction} NULLS LAST,id) FROM rows),'[]') AS items,
      (SELECT count(*)::int FROM filtered) AS total,
      (SELECT jsonb_build_object('total',count(*),'today',count(*) FILTER(WHERE day=to_char((clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date,'YYYY-MM-DD')),
        'confirmed',count(*) FILTER(WHERE status='confirmed'),'pending',count(*) FILTER(WHERE status IN ('requested','awaiting_confirmation')),
        'unassigned',count(*) FILTER(WHERE (begin IS NULL OR "technicianId" IS NULL) AND status NOT IN ('cancelled','completed'))) FROM filtered) AS summary`,
    [q.from,q.to,q.locationId??null,q.technicianId??null,q.resourceId??null,q.category??null,q.status??null,q.q??null,q.limit,q.offset,q.only??null,q.universe??null,all,staff.id]);
    return {...result,limit:q.limit,offset:q.offset,hasMore:q.offset+q.limit<result.total};
  }

  @Get('options')
  async options(@Req() {staff}:SessionRequest,@Query('locationId') raw:unknown,@Query('includeInactiveResources') inactive:unknown) {
    const locationId=raw===undefined?null:parse(raw);
    const all=await planningRead(this.db,staff,locationId);
    const includeInactive=inactive==='yes'&&staff.permissions.includes('workshop.appointments.manage');
    const {rows:[data]}=await this.db.pool.query(`SELECT
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',l.id,'name',l.name) ORDER BY l.name,l.id) FROM business_locations l
        WHERE l.active AND NOT l.is_demo AND l.capabilities @> '["workshop"]' AND ($3 OR EXISTS(
          SELECT 1 FROM staff_location_assignments a WHERE a.staff_id=$4 AND a.location_id=l.id))), '[]') AS locations,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',a.display_name) ORDER BY a.display_name,a.id)
        FROM staff_accounts a JOIN workshop_team_assignments t ON t.staff_id=a.id
        WHERE a.active AND t.active AND t.location_id=$1), '[]') AS technicians,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'type',r.type,'capacity',r.simultaneous_slots,'active',r.active) ORDER BY r.name,r.id)
        FROM workshop_planning_resources r WHERE (r.active OR $2) AND r.location_id=$1), '[]') AS resources`,[locationId,includeInactive,all,staff.id]);
    return data;
  }

  @Get('capacity')
  async capacity(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    const {locationId,day}=validate(c.setupFilters,raw);
    await planningRead(this.db,staff,locationId);
    return readCapacity(this.db,locationId,day);
  }

  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    const all=await planningRead(this.db,staff);
    const {rows:[record]}=await this.db.pool.query(`SELECT ${projection},r.contact_phone AS phone,r.contact_email AS email ${joins}
      WHERE r.id=$1 AND ($2 OR EXISTS(SELECT 1 FROM staff_location_assignments a WHERE a.staff_id=$3 AND a.location_id=loc.id))`,[parse(raw),all,staff.id]);
    if (!record) throw new NotFoundException();
    const {rows:[reception]}=await this.db.pool.query(`SELECT w.outcome,w.recorded_at AS "recordedAt",w.arrived_at AS "arrivedAt",
      a.display_name AS actor,w.mileage::text,w.reading_unit AS "readingUnit",w.registration,w.vehicle_serial AS serial,w.issue,
      w.condition_note AS condition,w.reason FROM workshop_receptions w JOIN staff_accounts a ON a.id=w.actor_id WHERE w.appointment_id=$1`,[record.id]);
    return {...record,reception:reception??null};
  }

  @Post()
  create(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    requirePermission(staff,'customers.read');
    const input=validate(c.intakeCreate,raw);
    return this.db.transaction(db=>createWorkshopIntake(db,this.requests,staff,input));
  }

  @Patch(':id/slot')
  slot(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const id=parse(rawId),input=validate(c.appointmentSlot,raw);
    return commercialWrite(this.db,staff.id,'workshop.planning.schedule',id,async db=>{
      const {rows:[current]}=await db.query(`SELECT r.version,r.status,s.triage_status,s.category_id,o.location_id AS "orderLocation" FROM requests r
        JOIN service_requests s ON s.request_id=r.id LEFT JOIN workshop_orders o ON o.appointment_id=s.request_id
        WHERE r.id=$1 FOR UPDATE OF r`,[id]);
      if (!current||current.version!==input.expectedVersion||!['requested','awaiting_confirmation','confirmed'].includes(current.status)||['closed','rejected'].includes(current.triage_status))
        throw new ConflictException('Appointment state or version changed');
      if (current.orderLocation&&current.orderLocation!==input.locationId) throw new ConflictException('Work order already assigned to another workshop');
      const actual=await slotAvailability(db,id,input);
      await assertWorkshopQualification(db,input.locationId,current.category_id,input.technicianId,input.day);
      await db.query(`INSERT INTO workshop_appointment_plans(appointment_id,location_id,customer_id,technician_id,resource_id,
        day,begin_minute,end_minute,slot_start_at,slot_end_at,note,updated_by)
        SELECT $1,$2,s.customer_id,$3,$4,$5,$6,$7,$8,$9,$10,$11 FROM service_requests s WHERE s.request_id=$1
        ON CONFLICT(appointment_id) DO UPDATE SET location_id=EXCLUDED.location_id,technician_id=EXCLUDED.technician_id,
        resource_id=EXCLUDED.resource_id,day=EXCLUDED.day,begin_minute=EXCLUDED.begin_minute,end_minute=EXCLUDED.end_minute,
        slot_start_at=EXCLUDED.slot_start_at,slot_end_at=EXCLUDED.slot_end_at,note=EXCLUDED.note,
        updated_by=EXCLUDED.updated_by,updated_at=clock_timestamp(),active=true`,
      [id,input.locationId,input.technicianId,input.resourceId,input.day,input.begin,input.end,actual.start,actual.finish,input.note,staff.id]);
      await db.query('UPDATE service_requests SET workshop_location_id=$2,appointment_reference=coalesce(appointment_reference,nextval(\'workshop_appointment_reference_seq\')) WHERE request_id=$1',[id,input.locationId]);
      const confirmed=input.confirm||current.status==='confirmed';
      const record=await this.requests.updateStatusIn(db,id,{expectedVersion:input.expectedVersion,
        status:confirmed?'confirmed':current.status,confirmedDate:confirmed?input.day:undefined,
        note:input.note||'Interval de atelier alocat'},staff.id);
      return {id,revision:record.version};
    });
  }

  @Patch(':id/cancel')
  cancel(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const id=parse(rawId),input=validate(c.planCancel,raw);
    return commercialWrite(this.db,staff.id,'workshop.planning.cancel',id,async db=>{
      const {rows:[current]}=await db.query(`SELECT r.status FROM requests r JOIN service_requests s ON s.request_id=r.id
        WHERE r.id=$1 FOR UPDATE OF r`,[id]);
      if (!current||!['requested','awaiting_confirmation','confirmed'].includes(current.status)) throw new ConflictException('This appointment can no longer be cancelled');
      if ((await db.query("SELECT 1 FROM workshop_orders WHERE appointment_id=$1 AND status IN ('open','in_progress')",[id])).rowCount)
        throw new ConflictException('Resolve the active work order before cancelling');
      const record=await this.requests.updateStatusIn(db,id,{expectedVersion:input.expectedVersion,status:'cancelled',note:input.reason},staff.id);
      await db.query('UPDATE workshop_appointment_plans SET active=false,updated_at=clock_timestamp() WHERE appointment_id=$1',[id]);
      return {id,revision:record.version};
    });
  }

  @Patch(':id/reception')
  receive(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const input=validate(c.receptionInput,raw),id=parse(rawId);
    return commercialWrite(this.db,staff.id,'workshop.planning.'+input.outcome,id,async db=>{
      const {rows:[current]}=await db.query(`SELECT r.status,r.version,p.slot_end_at FROM requests r
        JOIN service_requests s ON s.request_id=r.id LEFT JOIN workshop_appointment_plans p ON p.appointment_id=r.id
        WHERE r.id=$1 FOR UPDATE OF r`,[id]);
      if (!current||current.version!==input.expectedVersion||current.status!=='confirmed') throw new ConflictException('Confirmed appointment required');
      if (input.outcome==='no_show'&&(!current.slot_end_at||current.slot_end_at.getTime()>Date.now()))
        throw new ConflictException('Reception cannot be marked absent before the booked end time');
      if (input.outcome==='no_show'&&(await db.query("SELECT 1 FROM workshop_orders WHERE appointment_id=$1 AND status IN ('open','in_progress')",[id])).rowCount)
        throw new ConflictException('Resolve the active work order first');
      await db.query(`INSERT INTO workshop_receptions(appointment_id,outcome,actor_id,arrived_at,mileage,reading_unit,registration,vehicle_serial,
        issue,condition_note,reason) VALUES($1,$2,$3,CASE WHEN $2='arrived' THEN clock_timestamp() END,$4,$5,$6,$7,$8,$9,$10)`,
      [id,input.outcome,staff.id,input.mileage,input.readingUnit,input.registration||null,input.serial||null,input.issue||null,input.condition||null,input.reason||null]);
      const record=await this.requests.updateStatusIn(db,id,{expectedVersion:input.expectedVersion,
        status:input.outcome==='no_show'?'cancelled':'confirmed',note:input.outcome==='no_show'?input.reason:'Sosire consemnată'},staff.id);
      return {id,revision:record.version};
    });
  }

  @Post('resources')
  resource(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const input=validate(c.resourceInput,raw),id=input.id??randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.planning.resource',id,async db=>{
      await lockWorkshop(db,input.locationId);
      await location(db,input.locationId);
      if (input.id) {
        if (input.capacity!==undefined&&(await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
          CROSS JOIN LATERAL generate_series(p.begin_minute,p.end_minute-1) m
          WHERE p.resource_id=$1 AND p.active AND r.status NOT IN ('completed','cancelled') AND p.slot_end_at>clock_timestamp()
          GROUP BY p.day,m HAVING count(*)>$2 LIMIT 1`,[id,input.capacity])).rowCount)
          throw new ConflictException('Future allocations exceed the requested resource capacity');
        if (!input.active&&(await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
          WHERE p.resource_id=$1 AND p.active AND r.status NOT IN ('completed','cancelled') AND p.slot_end_at>clock_timestamp() LIMIT 1`,[id])).rowCount)
          throw new ConflictException('Future appointments use this resource');
        if (!(await db.query('UPDATE workshop_planning_resources SET name=$3,type=$4,active=$5,simultaneous_slots=coalesce($6,simultaneous_slots) WHERE id=$1 AND location_id=$2',
          [id,input.locationId,input.name,input.type,input.active,input.capacity??null])).rowCount) throw new NotFoundException();
      } else await db.query('INSERT INTO workshop_planning_resources(id,location_id,name,type,active,simultaneous_slots) VALUES($1,$2,$3,$4,$5,$6)',
        [id,input.locationId,input.name,input.type,input.active,input.capacity??1]);
      return {id,revision:1};
    });
  }

  @Post('hours')
  hours(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const input=validate(c.hourInput,raw),id=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.planning.hours',input.locationId,async db=>{
      await lockWorkshop(db,input.locationId,input.technicianId);
      await checkTarget(db,input);
      if ((await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
        WHERE p.location_id=$1 AND extract(isodow FROM p.day)=$2 AND p.active AND r.status NOT IN ('completed','cancelled')
        AND p.slot_end_at>clock_timestamp() AND ($3::uuid IS NULL OR p.technician_id=$3) AND ($4::uuid IS NULL OR p.resource_id=$4)
        AND (p.begin_minute<$5 OR p.end_minute>$6)
        AND ($7::date IS NULL OR p.day>=$7) AND ($8::date IS NULL OR p.day<=$8) LIMIT 1`,
      [input.locationId,input.weekday,input.technicianId,input.resourceId,input.open,input.close,input.validFrom??null,input.validUntil??null])).rowCount)
        throw new ConflictException('Existing scheduled intervals fall outside these hours');
      if (input.validFrom) {
        if ((await db.query("SELECT 1 WHERE $1::date<(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date",[input.validFrom])).rowCount)
          throw new BadRequestException('Effective schedule cannot change a past period');
        if ((await db.query(`SELECT 1 FROM workshop_schedule_versions WHERE location_id=$1 AND weekday=$2
          AND staff_id IS NOT DISTINCT FROM $3 AND resource_id IS NOT DISTINCT FROM $4
          AND (ends_on IS NULL OR ends_on>=$5) AND ($6::date IS NULL OR starts_on<=$6)`,
        [input.locationId,input.weekday,input.technicianId,input.resourceId,input.validFrom,input.validUntil??null])).rowCount)
          throw new ConflictException('Another effective schedule covers this period');
        await db.query(`INSERT INTO workshop_schedule_versions(id,location_id,staff_id,resource_id,weekday,starts_on,ends_on,open_minute,close_minute,recorded_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [id,input.locationId,input.technicianId,input.resourceId,input.weekday,input.validFrom,input.validUntil??null,input.open,input.close,staff.id]);
        return {id,revision:1};
      }
      await db.query(`INSERT INTO workshop_hours_history(schedule_id,previous_open,previous_close,changed_by)
        SELECT id,open_minute,close_minute,$7 FROM workshop_planning_hours WHERE location_id=$1 AND weekday=$2
        AND staff_id IS NOT DISTINCT FROM $3 AND resource_id IS NOT DISTINCT FROM $4
        AND (open_minute<>$5 OR close_minute<>$6)`,[input.locationId,input.weekday,input.technicianId,input.resourceId,input.open,input.close,staff.id]);
      const result=await db.query(`UPDATE workshop_planning_hours SET open_minute=$5,close_minute=$6
        WHERE location_id=$1 AND weekday=$2 AND staff_id IS NOT DISTINCT FROM $3 AND resource_id IS NOT DISTINCT FROM $4 RETURNING id`,
      [input.locationId,input.weekday,input.technicianId,input.resourceId,input.open,input.close]);
      if (result.rowCount) return {id:result.rows[0].id,revision:1};
      await db.query(`INSERT INTO workshop_planning_hours(id,location_id,weekday,staff_id,resource_id,open_minute,close_minute)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[id,input.locationId,input.weekday,input.technicianId,input.resourceId,input.open,input.close]);
      return {id,revision:1};
    });
  }

  @Post('blocks')
  block(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const input=validate(c.blockInput,raw),id=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.planning.block',input.locationId,async db=>{
      await lockWorkshop(db,input.locationId,input.technicianId);
      await checkTarget(db,input);
      if (await overlap(db,undefined,input)) throw new ConflictException('Existing appointment overlaps this blocked interval');
      await db.query(`INSERT INTO workshop_planning_blocks(id,location_id,staff_id,resource_id,day,from_minute,to_minute,reason)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[id,input.locationId,input.technicianId,input.resourceId,input.day,input.begin,input.end,input.reason]);
      return {id,revision:1};
    });
  }

  @Patch('blocks/:id')
  removeBlock(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    access(staff,'workshop.appointments.manage');
    const id=parse(raw);
    return commercialWrite(this.db,staff.id,'workshop.planning.unblock',id,async db=>{
      const {rows:[target]}=await db.query('SELECT location_id,staff_id FROM workshop_planning_blocks WHERE id=$1 AND active',[id]);
      if (!target) throw new NotFoundException();
      await lockWorkshop(db,target.location_id,target.staff_id);
      await db.query('UPDATE workshop_planning_blocks SET active=false WHERE id=$1',[id]);
      return {id,revision:1};
    });
  }
}
export function readCapacity(database:Database,locationId:string,day:string) {
  return database.transaction(async db=>{
      await location(db,locationId);
      const {rows}=await db.query(`WITH owners AS (
        SELECT l.id,l.name,'location' AS target,NULL::uuid AS technician,NULL::uuid AS resource FROM business_locations l WHERE l.id=$1
        UNION ALL SELECT s.id,s.display_name,'technician',s.id,NULL::uuid FROM staff_accounts s JOIN workshop_team_assignments t ON t.staff_id=s.id
          WHERE t.location_id=$1 AND s.active AND t.active
        UNION ALL SELECT r.id,r.name,'resource',NULL::uuid,r.id FROM workshop_planning_resources r WHERE r.location_id=$1 AND r.active)
        SELECT o.id,o.name,o.target,h.open_minute AS open,h.close_minute AS close,
          CASE WHEN h.id IS NULL OR location_hours.id IS NULL THEN NULL
            WHEN o.target='technician' THEN (SELECT count(*)::int FROM workshop_staff_capacity($1,o.technician,$2)) ELSE (
            SELECT count(*)::int FROM generate_series(greatest(h.open_minute,location_hours.open_minute),
              least(h.close_minute,location_hours.close_minute)-1) i
            WHERE NOT EXISTS (SELECT 1 FROM workshop_planning_blocks b WHERE b.location_id=$1 AND b.day=$2 AND b.active
              AND i>=b.from_minute AND i<b.to_minute AND ((b.staff_id IS NULL AND b.resource_id IS NULL) OR
              (b.staff_id IS NOT DISTINCT FROM o.technician AND b.resource_id IS NOT DISTINCT FROM o.resource)))) END AS available,
          (SELECT count(DISTINCT i)::int FROM workshop_appointment_plans p JOIN requests q ON q.id=p.appointment_id,
            generate_series(p.begin_minute,p.end_minute-1) i WHERE p.location_id=$1 AND p.day=$2 AND p.active
            AND q.status NOT IN ('completed','cancelled') AND (o.target='location' OR p.technician_id=o.technician OR p.resource_id=o.resource)) AS allocated,
          coalesce((SELECT jsonb_agg(jsonb_build_object('id',b.id,'begin',b.from_minute,'end',b.to_minute,'reason',b.reason) ORDER BY b.from_minute,b.id)
            FROM workshop_planning_blocks b WHERE b.location_id=$1 AND b.day=$2 AND b.active
            AND b.staff_id IS NOT DISTINCT FROM o.technician AND b.resource_id IS NOT DISTINCT FROM o.resource),'[]') AS blocks
        FROM owners o LEFT JOIN LATERAL workshop_hours_on($1,o.technician,o.resource,$2) h ON true
        LEFT JOIN LATERAL workshop_hours_on($1,NULL,NULL,$2) location_hours ON true ORDER BY o.target,o.name,o.id`,[locationId,day]);
      const {rows:[{unassigned}]}=await db.query(`SELECT count(*)::int AS unassigned ${joins} WHERE ${dayExpr}=$2::date AND loc.id=$1
        AND r.status NOT IN ('cancelled','completed') AND (p.appointment_id IS NULL OR p.technician_id IS NULL)`,[locationId,day]);
      return {day,rows,unassigned};
    });
}

export const workshopUniverse=`CASE WHEN s.vehicle_type IN ('motocicletă','scuter') THEN 'moto'
  WHEN s.vehicle_type IN ('bicicletă','e-bike') THEN 'velo' WHEN s.vehicle_type IN ('ATV','SSV') THEN 'atv-ssv'
  WHEN s.vehicle_type='snowmobil' THEN 'snow' WHEN s.vehicle_type IN ('jet ski','ambarcațiune') THEN 'marine' END`;
export async function createWorkshopIntake(db:PoolClient,requests:RequestsRepository,staff:Staff,
  input:z.infer<typeof c.intakeCreate>|z.infer<typeof c.manualIntake>) {
  await location(db,input.locationId);
  const {rows:[client]}=await db.query('SELECT name,email,phone FROM customers WHERE id=$1',[input.customerId]);
  if (!client||(!client.phone&&!client.email)) throw new BadRequestException('Customer requires a contact channel');
  const receipt=await requests.createIn(db,{
    kind:'appointment',contact:{name:client.name,phone:client.phone??'',email:client.email??undefined},
    vehicle:input.vehicle,categoryId:input.category,description:input.description,preferredDate:input.day,workshopLocationId:input.locationId,
  });
  await db.query('UPDATE service_requests SET customer_id=$2,source_channel=$3 WHERE request_id=$1',
    [receipt.id,input.customerId,'source' in input?input.source:null]);
  return commercialRecord(db,staff,receipt.id,'workshop.planning.intake',1);
}
async function location(db:PoolClient,id:string) {
  if (!(await db.query(`SELECT 1 FROM business_locations WHERE id=$1 AND active AND NOT is_demo AND capabilities @> '["workshop"]'`,[id])).rowCount)
    throw new NotFoundException('Operational workshop location required');
}
async function commercialRecord(db:PoolClient,staff:Staff,id:string,action:string,revision:number) {
  await writeAudit(db,staff.id,action,id);
  return {id,revision};
}
export async function lockWorkshop(db:PoolClient,locationId:string,tech?:string|null) {
  for (const key of ['workshop/location/'+locationId,...(tech?['workshop/technician/'+tech]:[])])
    await db.query("SELECT pg_advisory_xact_lock(hashtext(current_schema()),hashtext($1))",[key]);
}
async function checkTarget(db:PoolClient,target:Target) {
  await location(db,target.locationId);
  if (target.technicianId&&!(await db.query(`SELECT 1 FROM workshop_team_assignments t JOIN staff_accounts a ON a.id=t.staff_id
    WHERE t.location_id=$1 AND t.staff_id=$2 AND t.active AND a.active FOR SHARE OF t`,[target.locationId,target.technicianId])).rowCount)
    throw new ConflictException('Technician is not active at this workshop');
  if (target.resourceId&&!(await db.query('SELECT 1 FROM workshop_planning_resources WHERE id=$2 AND location_id=$1 AND active',
    [target.locationId,target.resourceId])).rowCount) throw new ConflictException('Resource is not active at this workshop');
}
async function overlap(db:PoolClient,skip:string|undefined,input:Target&{day:string;begin:number;end:number}) {
  return Boolean((await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
    WHERE ($1::uuid IS NULL OR p.appointment_id<>$1) AND p.active AND r.status NOT IN ('cancelled','completed')
    AND p.day=$2 AND p.begin_minute<$4 AND p.end_minute>$3 AND
    (($5::uuid IS NOT NULL AND p.technician_id=$5) OR ($6::uuid IS NOT NULL AND p.resource_id=$6) OR
      ($1::uuid IS NULL AND $5 IS NULL AND $6 IS NULL AND p.location_id=$7)) LIMIT 1`,
  [skip??null,input.day,input.begin,input.end,input.technicianId,input.resourceId,input.locationId])).rowCount);
}
async function slotAvailability(db:PoolClient,skip:string,input:z.infer<typeof c.appointmentSlot>) {
  await lockWorkshop(db,input.locationId,input.technicianId);await checkTarget(db,input);
  const {rows:[times]}=await db.query(`SELECT
    ($1::date+$2*interval '1 minute') AT TIME ZONE 'Europe/Bucharest' AS start,
    ($1::date+$3*interval '1 minute') AT TIME ZONE 'Europe/Bucharest' AS finish,
    (($1::date+$2*interval '1 minute') AT TIME ZONE 'Europe/Bucharest')>=clock_timestamp() AS future,
    ((($1::date+$2*interval '1 minute') AT TIME ZONE 'Europe/Bucharest') AT TIME ZONE 'Europe/Bucharest')=$1::date+$2*interval '1 minute'
    AND ((($1::date+$3*interval '1 minute') AT TIME ZONE 'Europe/Bucharest') AT TIME ZONE 'Europe/Bucharest')=$1::date+$3*interval '1 minute' AS valid`,
  [input.day,input.begin,input.end]);
  if (!times.future||!times.valid) throw new BadRequestException('Choose a valid future interval in Europe/Bucharest');
  const scopes=[[null,null],...(input.technicianId?[[input.technicianId,null]]:[]),...(input.resourceId?[[null,input.resourceId]]:[])];
  for (const [staff,resource] of scopes) {
    if (!(await db.query(`SELECT 1 FROM workshop_hours_on($1,$3,$4,$2) WHERE open_minute<=$5 AND close_minute>=$6`,[input.locationId,input.day,staff,resource,input.begin,input.end])).rowCount)
      throw new ConflictException('Configure working hours or choose an interval within them');
  }
  if ((await db.query(`SELECT 1 FROM workshop_planning_blocks WHERE active AND day=$2
    AND from_minute<$4 AND to_minute>$3 AND ((location_id=$1 AND staff_id IS NULL AND resource_id IS NULL)
      OR ($5::uuid IS NOT NULL AND staff_id=$5) OR ($6::uuid IS NOT NULL AND resource_id=$6)) LIMIT 1`,
  [input.locationId,input.day,input.begin,input.end,input.technicianId,input.resourceId])).rowCount||await overlap(db,skip,{...input,resourceId:null}))
    throw new ConflictException('The interval is already allocated or blocked');
  if (input.resourceId&&(await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
    JOIN workshop_planning_resources res ON res.id=p.resource_id
    CROSS JOIN LATERAL generate_series(greatest(p.begin_minute,$4::int),least(p.end_minute,$5::int)-1) m
    WHERE p.resource_id=$1 AND p.day=$2 AND p.appointment_id<>$3 AND p.active AND r.status NOT IN ('completed','cancelled')
      AND p.begin_minute<$5 AND p.end_minute>$4 GROUP BY m,res.simultaneous_slots HAVING count(*)>=res.simultaneous_slots LIMIT 1`,
  [input.resourceId,input.day,skip,input.begin,input.end])).rowCount) throw new ConflictException('The resource has no spare simultaneous slot');
  return times as {start:Date;finish:Date};
}
