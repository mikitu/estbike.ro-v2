import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { demoContentEnabled } from '../../core/config';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

import { assertDeactivation,assertWorkshopQualification } from '../workshop/team-eligibility';
import { lockWorkshop } from '../workshop/planning';

const states = z.enum(['open','in_progress','completed','cancelled']);
const revision = z.number().int().positive();
const summary = z.string().trim().min(1).max(2000);
const term = z.string().trim().max(120).regex(/^[^\x00]*$/).default('');
export const newWorkshopOrder = z.strictObject({ appointmentId:canonicalId,locationId:canonicalId,summary });
export const workshopOrderUpdate = z.strictObject({
  expectedRevision:revision,status:states,summary,technicianId:canonicalId.nullable(),
});
export const workshopTeamUpdate = z.strictObject({
  locationId:canonicalId,staffId:canonicalId,active:z.boolean(),expectedRevision:revision.nullable(),
});
export const workshopOrderRow = z.object({
  id:canonicalId,appointmentId:canonicalId,locationId:canonicalId,location:z.string(),manufacturer:z.string(),model:z.string(),
  summary:z.string(),technicianId:canonicalId.nullable(),technician:z.string().nullable(),
  status:states,revision,createdAt:z.iso.datetime(),finishedAt:z.iso.datetime().nullable(),
});
export const teamMember = z.object({ staffId:canonicalId,locationId:canonicalId,name:z.string(),location:z.string(),active:z.boolean(),revision });
const transitions: Record<z.infer<typeof states>, readonly z.infer<typeof states>[]> = { open:['open','in_progress','cancelled'],in_progress:['in_progress','completed','cancelled'],completed:[],cancelled:[] };

@Controller('v1/staff/workshop')
@UseGuards(SessionGuard)
export class WorkshopOrdersController {
  constructor(private readonly database: Database) {}

  @Get('orders')
  async orders(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    this.access(staff);
    const filter = validate(pageQuery.extend({ q:term,status:states.optional(),orderId:canonicalId.optional() }),values);
    const { rows } = await this.database.pool.query(`SELECT o.id,o.appointment_id AS "appointmentId",o.location_id AS "locationId",
      l.name AS location,s.manufacturer,s.model,o.summary,o.technician_id AS "technicianId",a.display_name AS technician,o.status,o.revision,
      o.created_at AS "createdAt",o.finished_at AS "finishedAt"
      FROM workshop_orders o JOIN service_requests s ON s.request_id=o.appointment_id JOIN business_locations l ON l.id=o.location_id
      LEFT JOIN staff_accounts a ON a.id=o.technician_id WHERE ($1::text IS NULL OR o.status=$1) AND ($2::uuid IS NULL OR o.id=$2)
       AND strpos(lower(concat_ws(' ',o.id::text,s.manufacturer,s.model,o.summary,l.name,a.display_name)),lower($3))>0
      ORDER BY COALESCE(o.finished_at,o.created_at) DESC,o.id LIMIT $4 OFFSET $5`,
    [filter.status??null,filter.orderId??null,filter.q,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Post('orders')
  create(@Req() { staff }: SessionRequest,@Body() payload: unknown) {
    this.access(staff,true);
    const input = validate(newWorkshopOrder,payload);
    const id = randomUUID();
    return commercialWrite(this.database,staff.id,'workshop.order.create',id,async connection => {
      const appointment = await connection.query(`SELECT s.workshop_location_id AS location FROM requests r JOIN service_requests s ON r.id=s.request_id
        WHERE r.id=$1 AND r.status IN ('confirmed','in_progress') AND s.confirmed_date IS NOT NULL FOR UPDATE OF r`,[input.appointmentId]);
      if (!appointment.rowCount) throw new ConflictException('Confirmed appointment required');
      const { rows:[location] } = await connection.query<{ id:string;slug:string }>(`SELECT id,slug FROM business_locations
        WHERE id=$1 AND active AND capabilities @> '["workshop"]'::jsonb AND ($2 OR NOT is_demo)`,[input.locationId,demoContentEnabled()]);
      if (!location) throw new NotFoundException('Workshop location not found');
      const booked = appointment.rows[0].location;
      if (booked && booked!==location.id && booked!==location.slug) throw new ConflictException('Appointment assigned to another workshop');
      await connection.query(`INSERT INTO workshop_orders(id,appointment_id,location_id,summary,created_by) VALUES($1,$2,$3,$4,$5)`,
      [id,input.appointmentId,location.id,input.summary,staff.id]);
      return { id };
    });
  }

  @Patch('orders/:id')
  update(@Req() { staff }: SessionRequest,@Param('id') raw: unknown,@Body() payload: unknown) {
    this.access(staff,true);
    const id = validate(canonicalId,raw);
    const input = validate(workshopOrderUpdate,payload);
    return commercialWrite(this.database,staff.id,'workshop.order.update',id,async connection => {
      const { rows:[current] } = await connection.query<{ status:keyof typeof transitions;location:string;revision:number;workflow_stage:string|null;category_id:string }>(
        `SELECT o.status,o.location_id AS location,o.revision,o.workflow_stage,s.category_id FROM workshop_orders o
          JOIN service_requests s ON s.request_id=o.appointment_id WHERE o.id=$1 FOR UPDATE OF o`,[id]);
      if (!current) throw new NotFoundException('Work order not found');
      if (input.expectedRevision!==current.revision || !transitions[current.status].includes(input.status)) throw new ConflictException('Work order revision or transition is invalid');
      if (current.workflow_stage) throw new ConflictException('Use the managed workshop job workflow');
      if (['completed','cancelled'].includes(input.status) && (await connection.query(`SELECT 1 FROM stock_reservations
        WHERE workshop_order_id=$1 AND status='held' AND expires_at>clock_timestamp() LIMIT 1`,[id])).rowCount)
        throw new ConflictException('Settle held workshop consumables first');
      if (input.technicianId) {
        await assertWorkshopQualification(connection,current.location,current.category_id,input.technicianId);
        const assignment = await connection.query(`SELECT 1 FROM workshop_team_assignments t JOIN staff_accounts s ON s.id=t.staff_id
          WHERE t.staff_id=$1 AND t.location_id=$2 AND t.active AND s.active FOR SHARE OF t`,[input.technicianId,current.location]);
        if (!assignment.rowCount) throw new ConflictException('Active workshop team assignment required');
      }
      await connection.query(`UPDATE workshop_orders SET summary=$2,status=$3,technician_id=$4,revision=revision+1,
        finished_at=CASE WHEN $3 IN ('completed','cancelled') THEN clock_timestamp() ELSE NULL END WHERE id=$1`,
      [id,input.summary,input.status,input.technicianId]);
      return { id };
    });
  }

  @Get('team')
  async team(@Req() { staff }: SessionRequest,@Query() values: unknown) {
    this.access(staff);
    const filter = validate(pageQuery.extend({ locationId:canonicalId.optional() }),values);
    const { rows } = await this.database.pool.query(`SELECT t.staff_id AS "staffId",t.location_id AS "locationId",
      a.display_name AS name,l.name AS location,(t.active AND a.active AND l.active) AS active,t.revision
      FROM workshop_team_assignments t JOIN staff_accounts a ON a.id=t.staff_id JOIN business_locations l ON l.id=t.location_id
      WHERE ($1::uuid IS NULL OR l.id=$1) AND ($4 OR NOT l.is_demo)
      ORDER BY l.name,a.display_name,t.staff_id LIMIT $2 OFFSET $3`,[filter.locationId??null,filter.limit+1,filter.offset,demoContentEnabled()]);
    return page(rows,filter);
  }

  @Post('team')
  updateTeam(@Req() { staff }: SessionRequest,@Body() payload: unknown) {
    this.access(staff,true);
    const input = validate(workshopTeamUpdate,payload);
    return commercialWrite(this.database,staff.id,'workshop.team.update',input.staffId,async connection => {
      await lockWorkshop(connection,input.locationId,input.staffId);
      const location = await connection.query(`SELECT 1 FROM business_locations WHERE id=$1 AND active
        AND capabilities @> '["workshop"]'::jsonb AND ($2 OR NOT is_demo) FOR UPDATE`,[input.locationId,demoContentEnabled()]);
      if (!location.rowCount) throw new NotFoundException('Workshop location not found');
      const current = await connection.query<{ revision:number }>('SELECT revision FROM workshop_team_assignments WHERE location_id=$1 AND staff_id=$2 FOR UPDATE',
        [input.locationId,input.staffId]);
      if ((current.rows[0]?.revision??null)!==input.expectedRevision) throw new ConflictException('Team assignment revision changed');
      if (input.active && !(await connection.query('SELECT 1 FROM staff_accounts WHERE id=$1 AND active',[input.staffId])).rowCount)
        throw new NotFoundException('Active technician not found');
      if (!input.active) await assertDeactivation(connection,input.staffId,input.locationId);
      await connection.query(`INSERT INTO workshop_team_assignments(location_id,staff_id,active) VALUES($1,$2,$3)
        ON CONFLICT(location_id,staff_id) DO UPDATE SET active=excluded.active,revision=workshop_team_assignments.revision+1`,
      [input.locationId,input.staffId,input.active]);
      return { id:input.staffId };
    });
  }

  private access(staff:SessionRequest['staff'],write=false) {
    requirePermission(staff,'locations.all');
    requirePermission(staff,write?'workshop.appointments.manage':'workshop.appointments.read');
  }
}
