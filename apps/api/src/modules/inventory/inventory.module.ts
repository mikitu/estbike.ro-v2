import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { searchPage } from '../../core/search-page';
import { demoContentEnabled } from '../../core/config';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

import { StockReservationsController } from './reservations';
import { appendStockMovement, heldQuantity, lockStock, requireWarehouse } from './warehouse-stock';

export const stockAdjustment = z.strictObject({
  variantId: canonicalId,
  delta: z.number().int().min(-2147483647).max(2147483647).refine(value => value !== 0),
  reason: label,
  expectedMovementId: canonicalId.nullable().optional(),
});
const movementQuery = pageQuery.extend({
  q: z.string().trim().max(120).regex(/^[^\x00]*$/).default(""),
  variantId: canonicalId.optional(),
  movementId: canonicalId.optional(),
});

@Controller('v1/staff/inventory/:locationId')
@UseGuards(SessionGuard)
class InventoryController {
  constructor(private readonly database: Database) {}

  @Get('stock')
  async stock(@Req() { staff }: SessionRequest, @Param('locationId') raw: unknown, @Query() query: unknown) {
    requirePermission(staff, 'inventory.read');
    const locationId = validate(canonicalId, raw);
    await requireWarehouse(this.database, staff, locationId);
    return searchPage(this.database, query,
      `SELECT s.variant_id AS "variantId", v.sku, p.name AS product, s.physical_quantity AS "physicalQuantity",
         holds.reserved AS "reservedQuantity", s.physical_quantity-holds.reserved AS "availableQuantity"
       FROM stock_records s JOIN product_variants v ON s.variant_id = v.id JOIN products p ON p.id = v.product_id
       CROSS JOIN LATERAL (SELECT COALESCE(sum(quantity),0)::int AS reserved FROM stock_reservations r
        WHERE r.location_id=s.location_id AND r.variant_id=s.variant_id AND r.status='held' AND r.expires_at>statement_timestamp()) holds
       WHERE s.location_id = $4 AND ($5::boolean OR NOT (p.is_demo OR v.is_demo))
         AND strpos(lower(concat_ws(' ', v.sku, p.name)), lower($1)) > 0
       ORDER BY v.sku, v.id`, [locationId, demoContentEnabled()]);
  }

  @Get('movements')
  async movements(@Req() { staff }: SessionRequest, @Param('locationId') raw: unknown, @Query() query: unknown) {
    requirePermission(staff, 'inventory.read');
    const locationId = validate(canonicalId, raw);
    await requireWarehouse(this.database, staff, locationId);
    const filter = validate(movementQuery, query);
    const {rows} = await this.database.pool.query(
      `SELECT m.id, v.sku, p.name AS product, m.delta, m.physical_after AS "physicalAfter",
         (m.physical_after-m.delta) AS "physicalBefore", m.reason, m.recorded_at AS "recordedAt", actor.display_name AS operator
       FROM stock_movements m JOIN product_variants v ON v.id=m.variant_id JOIN products p ON p.id=v.product_id
       JOIN staff_accounts actor ON actor.id=m.recorded_by
       WHERE m.location_id=$4 AND ($5 OR NOT (p.is_demo OR v.is_demo))
         AND ($6::uuid IS NULL OR v.id=$6)
         AND ($7::uuid IS NULL OR m.id=$7)
         AND strpos(lower(concat_ws(' ', v.sku, p.name, m.reason)),lower($1))>0
       ORDER BY m.recorded_at DESC,m.id DESC LIMIT $2 OFFSET $3`,
      [filter.q, filter.limit + 1, filter.offset, locationId, demoContentEnabled(), filter.variantId ?? null, filter.movementId ?? null]);
    return page(rows,filter);
  }

  @Post('movements')
  async adjust(@Req() { staff }: SessionRequest, @Param('locationId') raw: unknown, @Body() body: unknown) {
    requirePermission(staff, 'inventory.adjust');
    const locationId = validate(canonicalId, raw);
    const input = validate(stockAdjustment, body);
    await requireWarehouse(this.database, staff, locationId);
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
      const physical = await lockStock(connection,locationId,input.variantId);
      if (input.expectedMovementId !== undefined) {
        const {rows: [last]} = await connection.query(
          `SELECT id FROM stock_movements WHERE location_id=$1 AND variant_id=$2
           ORDER BY recorded_at DESC,id DESC LIMIT 1`,[locationId,input.variantId]);
        if ((last?.id??null)!==input.expectedMovementId) throw new ConflictException('Stock changed');
      }
      const physicalQuantity = physical + input.delta;
      if (physicalQuantity < 0 || physicalQuantity > 2147483647) throw new ConflictException('Stock adjustment exceeds quantity bounds');
      if (BigInt(physicalQuantity) < await heldQuantity(connection,locationId,input.variantId))
        throw new ConflictException('Stock adjustment would consume held quantities');
      await appendStockMovement(connection,{ id,location: locationId,variant: input.variantId,delta: input.delta,
        quantity: physicalQuantity,reason: input.reason,actor: staff.id });
      return { id, physicalQuantity };
    });
  }
}

@Module({ imports: [IdentityModule], controllers: [InventoryController, StockReservationsController] })
export class InventoryModule {}
