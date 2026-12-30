import { ShowroomDocumentsController } from './showroom-documents';
import { ShowroomOemController } from './showroom-oem';
import { ShowroomImportController } from './showroom-imports';
import { publicVehicleSaleMode, vehicleLeadMode } from './sale-mode';
import { createSlug } from '../../core/catalogue-slug';
import { randomUUID } from 'node:crypto';
import {
  Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { attributes, canonicalId, description, label, page, pageQuery, slug, type PageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { publicationChecks, ShowroomManagement, ShowroomManagementController } from './showroom-management';
import { ShowroomAssetController, PublicShowroomAssetController, ShowroomFileController } from './showroom-assets';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

export const manufacturerInput = z.strictObject({ slug: slug.optional(), name: label, description });
export const vehicleInput = z.strictObject({
  manufacturerId: canonicalId,
  slug: slug.optional(),
  model: label,
  universe: z.enum(['moto', 'velo', 'atv-ssv', 'snow', 'marine']),
});
export const variantInput = z.strictObject({
  code: slug, label, modelYear: z.number().int().min(1880).max(2200),
  specifications: attributes,
  saleMode: vehicleLeadMode,
});

@Injectable()
class VehicleCatalogue {
  constructor(private readonly database: Database) {}

  async manufacturers(pagination: PageQuery, published: boolean) {
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT id, slug, name, description, published_at AS "publishedAt", is_demo AS "isDemo" FROM manufacturers
       WHERE (NOT is_demo AND ($1 = 0 OR published_at IS NOT NULL)) OR (is_demo AND $4::boolean)
       ORDER BY name, id LIMIT $2 OFFSET $3`,
      [Number(published), pagination.limit + 1, pagination.offset, demoContentEnabled()],
    );
    return page(rows, pagination);
  }

  async manufacturer(slug: string) {
    const { rows: [row] } = await this.database.pool.query<QueryResultRow>(
      `SELECT id, slug, name, description, published_at AS "publishedAt", is_demo AS "isDemo" FROM manufacturers
       WHERE (slug = $1 OR (profile->'formerSlugs' ? $1 AND NOT EXISTS
         (SELECT 1 FROM manufacturers WHERE slug=$1))) AND ((NOT is_demo AND published_at IS NOT NULL) OR (is_demo AND $2::boolean))`,
      [slug, demoContentEnabled()],
    );
    if (!row) throw new NotFoundException('Manufacturer not found');
    return row;
  }

  async vehicles(pagination: PageQuery, published: boolean, manufacturerId: string | null = null) {
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT v.id, v.slug, v.model, v.universe, v.manufacturer_id AS "manufacturerId", v.published_at AS "publishedAt", v.is_demo AS "isDemo"
       FROM vehicles v JOIN manufacturers m ON v.manufacturer_id = m.id
       WHERE ((NOT v.is_demo AND NOT m.is_demo AND ($1 = 0 OR (v.published_at IS NOT NULL AND m.published_at IS NOT NULL)))
         OR ((v.is_demo OR m.is_demo) AND $6::boolean))
         AND ($2::uuid IS NULL OR v.manufacturer_id = $3)
       ORDER BY v.model, v.id LIMIT $4 OFFSET $5`,
      [Number(published), manufacturerId, manufacturerId, pagination.limit + 1, pagination.offset, demoContentEnabled()],
    );
    return page(rows, pagination);
  }

  async vehicle(id: string, published: boolean) {
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT v.id, v.slug, v.model, v.universe, v.manufacturer_id AS "manufacturerId", v.published_at AS "publishedAt", v.is_demo AS "isDemo",
         a.id AS "variantId", a.code, a.label, a.model_year AS "modelYear", a.specifications,
         l.id AS "listingId", l.sale_mode AS "saleMode",l.amount_minor::text AS "listingAmount",
         l.currency AS "listingCurrency",l.price_visibility AS "priceVisibility",l.public_title AS "publicTitle",
         l.public_description AS "publicDescription",l.availability
       FROM vehicles v JOIN manufacturers m ON v.manufacturer_id = m.id
       LEFT JOIN vehicle_variants a ON a.vehicle_id = v.id AND (v.is_demo OR NOT a.is_demo)
         AND ($2=0 OR a.publication_state IS NULL OR a.publication_state='published')
       LEFT JOIN vehicle_listings l ON l.variant_id = a.id AND (a.is_demo OR NOT l.is_demo)
         AND ($2=0 OR ((l.publication_state IS NULL OR l.publication_state='published')
           AND (l.valid_until IS NULL OR l.valid_until >= (clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date)))
       WHERE v.id = $1 AND ((NOT v.is_demo AND NOT m.is_demo AND ($2 = 0 OR (v.published_at IS NOT NULL AND m.published_at IS NOT NULL)))
         OR ((v.is_demo OR m.is_demo) AND $3::boolean))
       ORDER BY a.model_year DESC, a.code, a.id`, [id, Number(published), demoContentEnabled()],
    );
    if (!rows.length) throw new NotFoundException('Vehicle not found');
    const { slug, model, universe, manufacturerId, publishedAt, isDemo } = rows[0];
    return { id, slug, model, universe, manufacturerId, publishedAt, isDemo,
      variants: rows.filter(row => row.variantId).map(row => ({
        id: row.variantId, code: row.code, label: row.label, modelYear: row.modelYear, specifications: row.specifications,
        listing: row.listingId ? { id: row.listingId, saleMode: published ? publicVehicleSaleMode(row.saleMode) : row.saleMode,
          ...(row.publicTitle&&{title:row.publicTitle}),...(row.publicDescription&&{description:row.publicDescription}),
          ...(row.priceVisibility==='fixed'&&row.listingAmount&&row.listingCurrency&&{amountMinor:row.listingAmount,currency:row.listingCurrency}),
          ...(row.availability&&{availability:row.availability}),
        } : null,
      })) };
  }

  async addManufacturer(actor: string, input: z.infer<typeof manufacturerInput>) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'manufacturers.create', id, async connection =>
      connection.query('INSERT INTO manufacturers (id, slug, name, description) VALUES ($1, $2, $3, $4)',
        [id, await createSlug(connection, 'manufacturers', input.name, input.slug), input.name, input.description ?? null]));
    return { id };
  }

  async addVehicle(actor: string, input: z.infer<typeof vehicleInput>) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'vehicles.create', id, async connection =>
      connection.query('INSERT INTO vehicles (id, manufacturer_id, slug, model, universe) VALUES ($1, $2, $3, $4, $5)',
        [id, input.manufacturerId, await createSlug(connection, 'vehicles', input.model, input.slug), input.model, input.universe]));
    return { id };
  }

  async addVariant(actor: string, vehicleId: string, input: z.infer<typeof variantInput>) {
    const id = randomUUID();
    const listingId = randomUUID();
    await commercialWrite(this.database, actor, 'vehicles.variant.create', id, async connection => {
      const { rows: [vehicle] } = await connection.query<QueryResultRow>(
        'SELECT published_at FROM vehicles WHERE id = $1 FOR UPDATE', [vehicleId],
      );
      if (!vehicle) throw new NotFoundException('Vehicle not found');
      if (vehicle.published_at) throw new ConflictException('Variants can only be added before publication');
      await connection.query(
        `INSERT INTO vehicle_variants (id, vehicle_id, code, label, model_year, specifications)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, vehicleId, input.code, input.label, input.modelYear, JSON.stringify(input.specifications)],
      );
      await connection.query('INSERT INTO vehicle_listings (id, variant_id, sale_mode) VALUES ($1, $2, $3)',
        [listingId, id, input.saleMode]);
    });
    return { id, listingId };
  }

  async publishManufacturer(actor: string, id: string) {
    const publishedAt = await commercialWrite(this.database, actor, 'manufacturers.publish', id, async connection => {
      const { rows: [manufacturer] } = await connection.query<QueryResultRow>(
        'SELECT * FROM manufacturers WHERE id = $1 FOR UPDATE', [id],
      );
      if (!manufacturer) throw new NotFoundException('Manufacturer not found');
      if (manufacturer.archived_at || (await publicationChecks(connection,'manufacturers',manufacturer)).length)
        throw new ConflictException('Manufacturer cannot be published');
      const date = manufacturer.published_at ?? new Date();
      await connection.query('UPDATE manufacturers SET published_at = $1,slug_locked=true,revision=revision+1,updated_at=clock_timestamp() WHERE id = $2', [date, id]);
      return date as Date;
    });
    return { id, publishedAt };
  }

  async publishVehicle(actor: string, id: string) {
    const publishedAt = await commercialWrite(this.database, actor, 'vehicles.publish', id, async connection => {
      const { rows: [vehicle] } = await connection.query<QueryResultRow>(
        `SELECT v.published_at,v.archived_at,(v.is_demo OR m.is_demo) AS is_demo,m.published_at AS manufacturer_published_at,
           EXISTS(SELECT 1 FROM vehicle_variants a JOIN vehicle_listings l ON l.variant_id = a.id WHERE a.vehicle_id = v.id AND NOT (a.is_demo OR l.is_demo)) AS listed
         FROM vehicles v JOIN manufacturers m ON v.manufacturer_id = m.id WHERE v.id = $1 FOR UPDATE`, [id],
      );
      if (!vehicle) throw new NotFoundException('Vehicle not found');
      if (vehicle.archived_at || vehicle.is_demo || !vehicle.manufacturer_published_at || !vehicle.listed) {
        throw new ConflictException('Publish the manufacturer and add a listed variant first');
      }
      const date = vehicle.published_at ?? new Date();
      await connection.query('UPDATE vehicles SET published_at = $1,slug_locked=true,revision=revision+1,updated_at=clock_timestamp() WHERE id = $2', [date, id]);
      return date as Date;
    });
    return { id, publishedAt };
  }
}

@Controller('v1/public')
class PublicVehiclesController {
  constructor(private readonly catalogue: VehicleCatalogue) {}

  @Get('manufacturers')
  manufacturers(@Query() query: unknown) {
    return this.catalogue.manufacturers(validate(pageQuery, query), true);
  }

  @Get('manufacturers/:slug')
  manufacturer(@Param('slug') value: unknown) {
    return this.catalogue.manufacturer(validate(slug, value));
  }

  @Get('manufacturers/:slug/vehicles')
  async manufacturerVehicles(@Param('slug') value: unknown, @Query() query: unknown) {
    const manufacturer = await this.catalogue.manufacturer(validate(slug, value));
    return this.catalogue.vehicles(validate(pageQuery, query), true, manufacturer.id);
  }

  @Get('vehicles')
  vehicles(@Query() query: unknown) {
    return this.catalogue.vehicles(validate(pageQuery, query), true);
  }

  @Get('vehicles/:id')
  detail(@Param('id') id: unknown) {
    return this.catalogue.vehicle(validate(canonicalId, id), true);
  }
}

@Controller('v1/staff')
@UseGuards(SessionGuard)
class StaffVehiclesController {
  constructor(private readonly catalogue: VehicleCatalogue) {}

  @Get('manufacturers')
  manufacturers(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'manufacturers.read');
    return this.catalogue.manufacturers(validate(pageQuery, query), false);
  }

  @Post('manufacturers')
  addManufacturer(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'manufacturers.manage');
    return this.catalogue.addManufacturer(staff.id, validate(manufacturerInput, body));
  }

  @Post('manufacturers/:id/publish')
  publishManufacturer(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'manufacturers.manage');
    return this.catalogue.publishManufacturer(staff.id, validate(canonicalId, id));
  }

  @Get('vehicles')
  vehicles(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'vehicles.read');
    return this.catalogue.vehicles(validate(pageQuery, query), false);
  }

  @Get('vehicles/:id')
  detail(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'vehicles.read');
    return this.catalogue.vehicle(validate(canonicalId, id), false);
  }

  @Post('vehicles')
  addVehicle(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'vehicles.manage');
    return this.catalogue.addVehicle(staff.id, validate(vehicleInput, body));
  }

  @Post('vehicles/:id/variants')
  addVariant(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'vehicles.manage');
    return this.catalogue.addVariant(staff.id, validate(canonicalId, id), validate(variantInput, body));
  }

  @Post('vehicles/:id/publish')
  publishVehicle(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'vehicles.publish');
    return this.catalogue.publishVehicle(staff.id, validate(canonicalId, id));
  }
}

@Module({ imports: [IdentityModule], providers: [VehicleCatalogue, ShowroomManagement], controllers: [PublicVehiclesController, StaffVehiclesController, ShowroomManagementController, ShowroomAssetController, PublicShowroomAssetController, ShowroomFileController, ShowroomDocumentsController, ShowroomOemController, ShowroomImportController] })
export class VehiclesModule {}
