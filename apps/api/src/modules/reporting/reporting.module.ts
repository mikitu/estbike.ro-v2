import { Controller, Get, Injectable, Module, NotFoundException, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { validate } from '../../core/validation';
import { Database } from '../../core/database';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

const date = z.iso.date().refine(value => value.slice(0, 4) >= '1000');
const reportQuery = z.strictObject({ from: date.optional(), until: date.optional(), locationId: canonicalId.optional() })
  .refine(query => !query.from || !query.until || query.from < query.until, 'until must be after from');

@Injectable()
class DashboardReadModel {
  constructor(private readonly database: Database) {}

  async summary(query: z.infer<typeof reportQuery>) {
    let locationSlug: string | null = null;
    if (query.locationId) {
      const { rows: [location] } = await this.database.pool.query<QueryResultRow & { slug: string }>(
        "SELECT slug FROM business_locations WHERE id = $1 AND active = TRUE AND capabilities @> '[\"workshop\"]'::jsonb",
        [query.locationId],
      );
      if (!location) throw new NotFoundException('Workshop location not found');
      locationSlug = location.slug;
    }
    const from = query.from ? new Date(query.from + 'T00:00:00Z') : null;
    const until = query.until ? new Date(query.until + 'T00:00:00Z') : null;
    const { rows: [row] } = await this.database.pool.query<QueryResultRow>(
      `SELECT COUNT(CASE WHEN r.kind = 'vehicle-enquiry' AND r.status = 'requested' THEN 1 END) AS "newEnquiries",
              COUNT(CASE WHEN r.kind = 'appointment' AND r.status = 'awaiting_confirmation'
                AND ($1::text IS NULL OR s.workshop_location_id = $2) THEN 1 END) AS "pendingAppointments"
       FROM requests r LEFT JOIN service_requests s ON s.request_id = r.id
       WHERE ($3::timestamptz IS NULL OR r.created_at >= $4) AND ($5::timestamptz IS NULL OR r.created_at < $6)`,
      [locationSlug, locationSlug, from, from, until, until],
    );
    return {
      newEnquiries: locationSlug ? undefined : Number(row.newEnquiries),
      pendingAppointments: Number(row.pendingAppointments),
    };

  }
}
@Controller('v1/staff/dashboard')
@UseGuards(SessionGuard)
class DashboardController {
  constructor(private readonly dashboard: DashboardReadModel) {}

  @Get()
  summary(@Req() { staff }: SessionRequest, @Query() input: unknown) {
    requirePermission(staff, 'reports.read');
    requirePermission(staff, 'locations.all');
    requirePermission(staff, 'sales.enquiries.read');
    requirePermission(staff, 'workshop.appointments.read');
    return this.dashboard.summary(validate(reportQuery, input));
  }
}

@Module({ imports: [IdentityModule], providers: [DashboardReadModel], controllers: [DashboardController] })
export class ReportingModule {}
