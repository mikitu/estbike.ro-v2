import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, ForbiddenException, Get, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { searchPage } from '../../core/search-page';
import { demoContentEnabled } from '../../core/config';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest, type StaffPrincipal } from '../identity/session.guard';

export const stockAdjustment = z.strictObject({
  variantId: canonicalId,
  delta: z.number().int().min(-2147483647).max(2147483647).refine(value => value !== 0),
  reason: label,
  expectedMovementId: canonicalId.nullable().optional(),
});
const movementQuery = pageQuery.extend({ q:z.string().trim().max(120).regex(/^[^\x00]*$/).default(""), variantId:canonicalId.optional() });

@Controller('v1/staff/inventory/:locationId')
@UseGuards(SessionGuard)
class InventoryController {
  constructor(private readonly database: Database) {}

  private async locationAccess(staff: StaffPrincipal, locationId: string) {
    const { rows: [access] } = await this.database.pool.query<QueryResultRow>(
      `SELECT l.id FROM business_locations l WHERE l.id = $1 AND l.active = TRUE AND (NOT l.is_demo OR $4::boolean)
       AND l.capabilities @> '["warehouse"]'::jsonb
       AND ($2 = 1 OR EXISTS (
         SELECT 1 FROM staff_location_assignments a WHERE a.location_id = l.id AND a.staff_id = $3
       ))`, [locationId, Number(staff.permissions.includes('locations.all')), staff.id, demoContentEnabled()],
    );
    if (!access) throw new ForbiddenException('Warehouse access required');
  }

  @Get('stock')
  async stock(@Req() { staff }: SessionRequest, @Param('locationId') raw: unknown, @Query() query: unknown) {
    requirePermission(staff, 'inventory.read');
    const locationId = validate(canonicalId, raw);
    await this.locationAccess(staff, locationId);
    return searchPage(this.database, query,
      `SELECT s.variant_id AS "variantId", v.sku, p.name AS product, s.physical_quantity AS "physicalQuantity"
       FROM stock_records s JOIN product_variants v ON s.variant_id = v.id JOIN products p ON p.id = v.product_id
       WHERE s.location_id = $4 AND ($5::boolean OR NOT (p.is_demo OR v.is_demo))
         AND strpos(lower(concat_ws(' ', v.sku, p.name)), lower($1)) > 0
       ORDER BY v.sku, v.id`, [locationId, demoContentEnabled()]);
  }

  @Get('movements')
  async movements(@Req() { staff }: SessionRequest, @Param('locationId') raw: unknown, @Query() query: unknown) {
    requirePermission(staff, 'inventory.read');
    const locationId = validate(canonicalId, raw);
    await this.locationAccess(staff, locationId);
    const filter = validate(movementQuery, query);
    const {rows} = await this.database.pool.query(
      `SELECT m.id, v.sku, p.name AS product, m.delta, m.physical_after AS "physicalAfter",
         (m.physical_after-m.delta) AS "physicalBefore", m.reason, m.recorded_at AS "recordedAt", actor.display_name AS operator
       FROM stock_movements m JOIN product_variants v ON v.id=m.variant_id JOIN products p ON p.id=v.product_id
       JOIN staff_accounts actor ON actor.id=m.recorded_by
       WHERE m.location_id=$4 AND ($5 OR NOT (p.is_demo OR v.is_demo))
         AND ($6::uuid IS NULL OR v.id=$6)
         AND strpos(lower(concat_ws(' ', v.sku, p.name, m.reason)),lower($1))>0
       ORDER BY m.recorded_at DESC,m.id DESC LIMIT $2 OFFSET $3`,
      [filter.q,filter.limit+1,filter.offset,locationId,demoContentEnabled(),filter.variantId??null]);
    return page(rows,filter);
  }

  @Post('movements')
  async adjust(@Req() { staff }: SessionRequest, @Param('locationId') raw: unknown, @Body() body: unknown) {
    requirePermission(staff, 'inventory.adjust');
    const locationId = validate(canonicalId, raw);
    const input = validate(stockAdjustment, body);
    await this.locationAccess(staff, locationId);
    const id = randomUUID();
    return commercialWrite(this.database, staff.id, 'inventory.adjust', id, async connection => {
      const { rows: [variant] } = await connection.query(
        `SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
         WHERE v.id=$1 AND ($2 OR NOT (p.is_demo OR v.is_demo))`, [input.variantId,demoContentEnabled()]);
      if (!variant) throw new NotFoundException('Variant not found');
      await connection.query(
        `INSERT INTO stock_records (location_id, variant_id) VALUES ($1, $2)
         ON CONFLICT (location_id, variant_id) DO NOTHING`, [locationId, input.variantId],
      );
      const { rows: [stock] } = await connection.query<QueryResultRow>(
        'SELECT physical_quantity FROM stock_records WHERE location_id = $1 AND variant_id = $2 FOR UPDATE',
        [locationId, input.variantId],
      );
      if (input.expectedMovementId !== undefined) {
        const {rows: [last]} = await connection.query(
          `SELECT id FROM stock_movements WHERE location_id=$1 AND variant_id=$2
           ORDER BY recorded_at DESC,id DESC LIMIT 1`,[locationId,input.variantId]);
        if ((last?.id??null)!==input.expectedMovementId) throw new ConflictException('Stock changed');
      }
      const physicalQuantity = Number(stock.physical_quantity) + input.delta;
      if (physicalQuantity < 0 || physicalQuantity > 2147483647) throw new ConflictException('Stock adjustment exceeds quantity bounds');
      await connection.query('UPDATE stock_records SET physical_quantity = $1 WHERE location_id = $2 AND variant_id = $3',
        [physicalQuantity, locationId, input.variantId]);
      await connection.query(
        `INSERT INTO stock_movements (id, location_id, variant_id, delta, physical_after, reason, recorded_by, recorded_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, GREATEST(clock_timestamp(),COALESCE((
           SELECT max(recorded_at) + interval '1 millisecond' FROM stock_movements
           WHERE location_id=$2 AND variant_id=$3
         ), '-infinity'::timestamptz)))`,
        [id, locationId, input.variantId, input.delta, physicalQuantity, input.reason, staff.id],
      );
      return { id, physicalQuantity };
    });
  }
}

@Module({ imports: [IdentityModule], controllers: [InventoryController] })
export class InventoryModule {}
