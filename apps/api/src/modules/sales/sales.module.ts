import { Body, ConflictException, Controller, Get, Headers, Injectable, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { requireJson, validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { filters, idempotencyKey, submission, statusUpdate } from '../requests/contracts';
import { RequestsModule } from '../requests/requests.module';
import { RequestsRepository } from '../requests/requests.repository';

export const salesIntake = submission.options[0].omit({ kind: true });
export const workflowFilters = filters.omit({ kind: true });
export const assignment = z.strictObject({ staffId: canonicalId, expectedVersion: statusUpdate.shape.expectedVersion });

@Injectable()
class SalesAssignments {
  constructor(private readonly database: Database, private readonly requests: RequestsRepository) {}

  async history(id: string, version: number) {
    const { rows: events } = await this.database.pool.query<QueryResultRow>(
      `SELECT previous_staff_id AS "previousStaffId", staff_id AS "staffId", changed_by AS "changedBy", changed_at AS "changedAt",
         version FROM sales_assignment_history WHERE request_id = $1 AND version <= $2 ORDER BY version`, [id, version],
    );
    return { assignedTo: events.at(-1)?.staffId ?? null, assignments: events };
  }

  async assign(id: string, actor: string, input: z.infer<typeof assignment>) {
    return this.database.transaction(async connection => {
      const { rows: [request] } = await connection.query<QueryResultRow>(
        "SELECT status, version FROM requests WHERE id = $1 AND kind = 'vehicle-enquiry' FOR UPDATE", [id],
      );
      if (!request) throw new NotFoundException('Sales enquiry not found');
      if (request.version !== input.expectedVersion) throw new ConflictException('Request version changed');
      const { rows: [target] } = await connection.query<QueryResultRow>(
        `SELECT a.id FROM staff_accounts a
         WHERE a.id = $1 AND a.active = TRUE AND EXISTS (
           SELECT 1 FROM staff_account_roles ar JOIN staff_role_permissions p ON p.role_code = ar.role_code
           WHERE ar.staff_id = a.id AND p.permission = 'sales.enquiries.read'
         ) FOR SHARE`, [input.staffId],
      );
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
    return this.requests.create({ kind: 'vehicle-enquiry', ...validate(salesIntake, payload) }, validate(idempotencyKey, key));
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
