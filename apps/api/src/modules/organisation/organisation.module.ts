import { createSlug } from '../../core/catalogue-slug';
import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId, page, pageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { writeAudit } from '../audit/audit';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest, type StaffPrincipal } from '../identity/session.guard';
import { validate } from '../../core/validation';

export const locationBody = z.strictObject({
  slug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(240).nullable().optional(),
  serviceBookingEnabled: z.boolean().optional(),
  capabilities: z.array(z.enum(['showroom', 'retail', 'workshop', 'warehouse', 'collection'])).min(1).max(5)
    .refine(values => new Set(values).size === values.length, 'Capabilities must be unique'),
});
export const updateLocationBody = locationBody.omit({ slug: true }).extend({
  revision: z.number().int().min(1).max(2147483646),
  active: z.boolean(),
});
const locationsQuery = pageQuery.extend({
  limit: pageQuery.shape.limit.prefault('100'),
  q: z.string().trim().max(120).optional(),
  includeInactive: z.enum(['0', '1']).optional(),
});
const locationColumns = `id,slug,name,address,capabilities,active,revision,service_booking_enabled AS "serviceBookingEnabled"`;

interface Location extends QueryResultRow {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  capabilities: string[];
  active: boolean;
  revision: number;
  serviceBookingEnabled: boolean;
}

@Injectable()
class LocationsRepository {
  constructor(private readonly database: Database) {}

  async list(staff: StaffPrincipal, query: z.infer<typeof locationsQuery>) {
    const { rows } = await this.database.pool.query<Location>(
      `SELECT ${locationColumns} FROM business_locations l
       WHERE (l.active OR $4::boolean) AND (NOT l.is_demo OR $3::boolean) AND ($1 = 1 OR EXISTS (
         SELECT 1 FROM staff_location_assignments a WHERE a.location_id = l.id AND a.staff_id = $2
       )) AND ($5::text IS NULL OR strpos(lower(concat_ws(' ', l.name, l.slug, l.address)), lower($5)) > 0)
       ORDER BY l.name, l.id LIMIT $6 OFFSET $7`,
      [Number(staff.permissions.includes('locations.all')), staff.id, demoContentEnabled(),
        query.includeInactive === '1', query.q || null, query.limit + 1, query.offset],
    );
    return page(rows, query);
  }

  async detail(staff: StaffPrincipal, id: string) {
    const { rows: [location] } = await this.database.pool.query<Location>(
      `SELECT ${locationColumns} FROM business_locations l WHERE l.id=$1 AND (NOT l.is_demo OR $2)
       AND ($3 OR (l.active AND EXISTS (SELECT 1 FROM staff_location_assignments a WHERE a.location_id=l.id AND a.staff_id=$4)))`,
      [id, demoContentEnabled(), staff.permissions.includes('locations.all'), staff.id],
    );
    if (!location) throw new NotFoundException('Location not found');
    return location;
  }

  async create(actor: string, location: z.infer<typeof locationBody>) {
    const id = randomUUID();
    return this.database.transaction(async connection => {
      const slug = await createSlug(connection, 'business_locations', location.name, location.slug);
      try {
        const { rows: [created] } = await connection.query<Location>(
          `INSERT INTO business_locations(id,slug,name,capabilities,address,service_booking_enabled)
           VALUES($1,$2,$3,$4,$5,$6) RETURNING ${locationColumns}`,
          [id, slug, location.name, JSON.stringify(location.capabilities), location.address ?? null, location.serviceBookingEnabled ?? true],
        );
        await writeAudit(connection, actor, 'locations.create', id);
        return created;
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === '23505') {
          throw new ConflictException('Location slug already exists');
        }
        throw error;
      }
    });
  }

  async update(actor: string, id: string, input: z.infer<typeof updateLocationBody>) {
    return this.database.transaction(async connection => {
      const { rows: [current] } = await connection.query<Location>(
        `SELECT ${locationColumns} FROM business_locations WHERE id=$1 AND (NOT is_demo OR $2) FOR UPDATE`,
        [id, demoContentEnabled()],
      );
      if (!current) throw new NotFoundException('Location not found');
      if (current.revision !== input.revision) throw new ConflictException('Location version has changed');
      const { rows: [updated] } = await connection.query<Location>(
        `UPDATE business_locations SET name=$2, capabilities=$3, address=$4, active=$5,
           service_booking_enabled=$6, revision=revision+1 WHERE id=$1 RETURNING ${locationColumns}`,
        [id, input.name, JSON.stringify(input.capabilities), input.address === undefined ? current.address : input.address,
          input.active, input.serviceBookingEnabled ?? current.serviceBookingEnabled],
      );
      await writeAudit(connection, actor, 'locations.update', id, 'staff', {
        fields: ['name', 'capabilities', 'address', 'active', 'serviceBookingEnabled'].filter(field =>
          JSON.stringify(current[field]) !== JSON.stringify(updated[field])),
        previousRevision: current.revision, revision: updated.revision,
      });
      return updated;
    });
  }

}
@Controller('v1/staff/locations')
@UseGuards(SessionGuard)
class LocationsController {
  constructor(private readonly locations: LocationsRepository) {}

  @Get()
  list(@Req() { staff }: SessionRequest, @Query() raw: unknown) {
    requirePermission(staff, 'locations.read');
    const query = validate(locationsQuery, raw);
    if (query.includeInactive === '1') requirePermission(staff, 'locations.all');
    return this.locations.list(staff, query);
  }

  @Get(':id')
  detail(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'locations.read');
    return this.locations.detail(staff, validate(canonicalId, id));
  }

  @Post()
  create(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'locations.manage');
    requirePermission(staff, 'locations.all');
    return this.locations.create(staff.id, validate(locationBody, body));
  }

  @Patch(':id')
  update(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'locations.manage');
    requirePermission(staff, 'locations.all');
    return this.locations.update(staff.id, validate(canonicalId, id), validate(updateLocationBody, body));
  }
}

@Module({ imports: [IdentityModule], providers: [LocationsRepository], controllers: [LocationsController] })
export class OrganisationModule {}
