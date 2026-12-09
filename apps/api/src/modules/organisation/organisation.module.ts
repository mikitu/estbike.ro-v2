import { createSlug } from '../../core/catalogue-slug';
import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, Injectable, Module, Post, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { writeAudit } from '../audit/audit';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest, type StaffPrincipal } from '../identity/session.guard';
import { validate } from '../../core/validation';

export const locationBody = z.strictObject({
  slug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  name: z.string().trim().min(1).max(120),
  capabilities: z.array(z.enum(['showroom', 'retail', 'workshop', 'warehouse', 'collection'])).min(1).max(5)
    .refine(values => new Set(values).size === values.length, 'Capabilities must be unique'),
});
interface Location extends QueryResultRow {
  id: string;
  slug: string;
  name: string;
  capabilities: string[];
}

@Injectable()
class LocationsRepository {
  constructor(private readonly database: Database) {}

  async list(staff: StaffPrincipal) {
    const { rows: items } = await this.database.pool.query<Location>(
      `SELECT l.id, l.slug, l.name, l.capabilities FROM business_locations l
       WHERE l.active = TRUE AND (NOT l.is_demo OR $3::boolean) AND ($1 = 1 OR EXISTS (
         SELECT 1 FROM staff_location_assignments a WHERE a.location_id = l.id AND a.staff_id = $2
       )) ORDER BY l.name, l.id LIMIT 101`,
      [Number(staff.permissions.includes('locations.all')), staff.id, demoContentEnabled()],
    );
    return { items: items.slice(0, 100), hasMore: items.length > 100 };
  }

  async create(actor: string, location: z.infer<typeof locationBody>) {
    const id = randomUUID();
    const assignedSlug = await this.database.transaction(async connection => {
      const assignedSlug = await createSlug(connection, 'business_locations', location.name, location.slug);
      try {
        await connection.query('INSERT INTO business_locations (id, slug, name, capabilities) VALUES ($1, $2, $3, $4)',
          [id, assignedSlug, location.name, JSON.stringify(location.capabilities)]);
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === '23505') {
          throw new ConflictException('Location slug already exists');
        }
        throw error;
      }
      await writeAudit(connection, actor, 'locations.create', id);
      return assignedSlug;
    });
    return { id, ...location, slug: assignedSlug };
  }
}
@Controller('v1/staff/locations')
@UseGuards(SessionGuard)
class LocationsController {
  constructor(private readonly locations: LocationsRepository) {}

  @Get()
  list(@Req() { staff }: SessionRequest) {
    requirePermission(staff, 'locations.read');
    return this.locations.list(staff);
  }

  @Post()
  create(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'locations.manage');
    requirePermission(staff, 'locations.all');
    return this.locations.create(staff.id, validate(locationBody, body));
  }
}

@Module({ imports: [IdentityModule], providers: [LocationsRepository], controllers: [LocationsController] })
export class OrganisationModule {}
