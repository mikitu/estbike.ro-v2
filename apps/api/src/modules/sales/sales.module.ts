import { Body, ConflictException, Controller, Get, Headers, Injectable, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { requireJson, validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { filters, idempotencyKey, submission, statusUpdate } from '../requests/contracts';
import { RequestsModule } from '../requests/requests.module';
import { RequestsRepository } from '../requests/requests.repository';

export const salesIntake = submission.options[0].omit({ kind: true }).extend({
  enquiryType: z.enum(['quote','availability','information','recommendation','test-ride']),
});
export const workflowFilters = filters.omit({ kind: true }).extend({assignedTo:canonicalId.optional()});
const assigneeFilters=pageQuery.extend({q:z.string().trim().max(120).regex(/^[^\x00]*$/).optional()});
const assignmentAccess=`a.active AND EXISTS(SELECT 1 FROM staff_account_roles ar JOIN staff_role_permissions p ON p.role_code=ar.role_code
  WHERE ar.staff_id=a.id AND p.permission='sales.enquiries.read') AND ($2::uuid IS NULL
    OR EXISTS(SELECT 1 FROM staff_location_assignments l WHERE l.staff_id=a.id AND l.location_id=$2)
    OR EXISTS(SELECT 1 FROM staff_account_roles ar JOIN staff_role_permissions p ON p.role_code=ar.role_code
      WHERE ar.staff_id=a.id AND p.permission='locations.all'))`;
const requestLocation=`SELECT r.id,coalesce(requested.id,listing.location_id) AS location_id
  FROM quote_requests q JOIN requests r ON r.id=q.request_id
  LEFT JOIN vehicle_listings listing ON listing.id::text=q.vehicle_context->>'listingId' AND NOT listing.is_demo
  LEFT JOIN LATERAL(SELECT id FROM business_locations loc WHERE loc.active AND NOT loc.is_demo
    AND (loc.id::text=q.vehicle_context->>'preferredLocation' OR loc.slug=q.vehicle_context->>'preferredLocation')
    ORDER BY (loc.id::text=q.vehicle_context->>'preferredLocation') DESC,loc.id LIMIT 1) requested ON true WHERE r.id=$1`;
export const assignment = z.strictObject({ staffId: canonicalId, expectedVersion: statusUpdate.shape.expectedVersion });

@Injectable()
class SalesAssignments {
  constructor(private readonly database: Database, private readonly requests: RequestsRepository) {}

  async history(id: string, version: number) {
    const { rows: events } = await this.database.pool.query<QueryResultRow>(
      `SELECT h.previous_staff_id AS "previousStaffId", h.staff_id AS "staffId", h.changed_by AS "changedBy", h.changed_at AS "changedAt",
         h.version,a.display_name AS "staffName" FROM sales_assignment_history h JOIN staff_accounts a ON a.id=h.staff_id
         WHERE h.request_id=$1 AND h.version<=$2 ORDER BY h.version`, [id, version],
    );
    return { assignedTo: events.at(-1)?.staffId ?? null, assignedToName:events.at(-1)?.staffName??null, assignments: events };
  }

  async options(requestId:string|null,filter:z.infer<typeof assigneeFilters>) {
    const scope=requestId?await this.database.pool.query(requestLocation,[requestId]):null;
    if (requestId&&!scope?.rowCount) throw new NotFoundException('Sales enquiry not found');
    const {rows}=await this.database.pool.query(`SELECT a.id,a.display_name AS label FROM staff_accounts a
      WHERE ($1::text IS NULL OR strpos(lower(a.display_name),lower($1))>0) AND ${assignmentAccess}
      ORDER BY a.display_name,a.id LIMIT $3 OFFSET $4`,[filter.q??null,scope?.rows[0]?.location_id??null,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  async assign(id: string, actor: string, input: z.infer<typeof assignment>) {
    return this.database.transaction(async connection => {
      const { rows: [request] } = await connection.query<QueryResultRow>(
        "SELECT status, version FROM requests WHERE id = $1 AND kind = 'vehicle-enquiry' FOR UPDATE", [id],
      );
      if (!request) throw new NotFoundException('Sales enquiry not found');
      if (request.version !== input.expectedVersion) throw new ConflictException('Request version changed');
      const {rows:[scope]}=await connection.query(requestLocation,[id]);
      const {rows:[target]}=await connection.query(`SELECT a.id FROM staff_accounts a WHERE a.id=$1 AND ${assignmentAccess} FOR SHARE OF a`,
        [input.staffId,scope?.location_id??null]);
      if (!target) throw new NotFoundException('Eligible sales operator not found');
      const { rows: [prior] } = await connection.query<QueryResultRow>(
        'SELECT staff_id FROM sales_assignments WHERE request_id = $1 FOR UPDATE', [id],
      );
      if (prior?.staff_id === input.staffId) return this.requests.detail(id, connection);
      const now = new Date();
      const version = request.version + 1;
      await connection.query('UPDATE requests SET version = $1, updated_at = $2 WHERE id = $3', [version, now, id]);
      await connection.query(
        `INSERT INTO request_status_history (request_id, version, from_status, to_status, changed_at, changed_by)
         VALUES ($1, $2, $3, $4, $5, $6)`, [id, version, request.status, request.status, now, actor],
      );
      await connection.query(
        `INSERT INTO sales_assignments (request_id, staff_id) VALUES ($1, $2)
         ON CONFLICT (request_id) DO UPDATE SET staff_id = EXCLUDED.staff_id`, [id, input.staffId],
      );
      await connection.query(
        `INSERT INTO sales_assignment_history (request_id, version, previous_staff_id, staff_id, changed_by, changed_at)
         VALUES ($1, $2, $3, $4, $5, $6)`, [id, version, prior?.staff_id ?? null, input.staffId, actor, now],
      );
      await writeAudit(connection, actor, 'sales.enquiries.assign', id);
      return this.requests.detail(id, connection);
    });
  }
}

@Controller('v1/public/sales/enquiries')
class PublicSalesController {
  constructor(private readonly requests: RequestsRepository) {}

  @Post()
  submit(@Body() payload: unknown, @Headers('idempotency-key') key: unknown, @Headers('content-type') type?: string) {
    requireJson(type);
    const { enquiryType, context, ...input } = validate(salesIntake, payload);
    return this.requests.create({ kind: 'vehicle-enquiry', enquiryType: 'quote', ...input,
      context: enquiryType==='quote' ? context : { ...context, enquiryType } }, validate(idempotencyKey, key));
  }
}

@Controller('v1/staff/sales/enquiries')
@UseGuards(SessionGuard)
class StaffSalesController {
  constructor(private readonly requests: RequestsRepository, private readonly assignments: SalesAssignments) {}

  @Get()
  list(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'sales.enquiries.read');
    return this.requests.list({ ...validate(workflowFilters, query), kind: 'vehicle-enquiry' });
  }

  @Get('assignees')
  assignees(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    requirePermission(staff,'sales.enquiries.read');
    const input=validate(assigneeFilters.extend({requestId:canonicalId.optional()}),raw);
    if(input.requestId) requirePermission(staff,'sales.enquiries.assign');
    return this.assignments.options(input.requestId??null,input);
  }

  @Get(':id')
  async detail(@Req() { staff }: SessionRequest, @Param('id') raw: unknown) {
    requirePermission(staff, 'sales.enquiries.read');
    const id = validate(canonicalId, raw);
    const request = await this.requests.detail(id, undefined, 'vehicle-enquiry');
    return { ...request, ...await this.assignments.history(id, request.version) };
  }

  @Post(':id/assignment')
  assign(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'sales.enquiries.assign');
    return this.assignments.assign(validate(canonicalId, id), staff.id, validate(assignment, body));
  }
}

@Module({ imports: [IdentityModule, RequestsModule], providers: [SalesAssignments], controllers: [PublicSalesController, StaffSalesController] })
export class SalesModule {}
