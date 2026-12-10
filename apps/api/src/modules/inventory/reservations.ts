import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { appendStockMovement, heldQuantity, lockStock, requireWarehouse } from './warehouse-stock';

const states = z.enum(['held','released','expired','consumed']);
export const reserveStock = z.strictObject({
  id: canonicalId, variantId: canonicalId, quantity: z.number().int().min(1).max(2147483647),
  durationMinutes: z.number().int().min(1).max(10080), reference: label, workshopOrderId: canonicalId.optional(),
});
export const settleStock = z.strictObject({ action: z.enum(['release','consume']) });
export const stockReservation = z.object({
  id: canonicalId, variantId: canonicalId, sku: z.string(), product: z.string(), quantity: z.number().int(),
  reference: z.string(), status: states, expiresAt: z.iso.datetime(), createdAt: z.iso.datetime(),
  createdBy: z.string(), settledAt: z.iso.datetime().nullable(), settledBy: z.string().nullable(), movementId: canonicalId.nullable(),
});
const queries = pageQuery.extend({ status: states.optional(), workshopOrderId: canonicalId.optional() });
type Existing = { location: string; variant: string; quantity: number; duration: number; reference: string; actor: string; order: string | null; status: string; expired: boolean };

@Controller('v1/staff/inventory/:locationId/reservations')
@UseGuards(SessionGuard)
export class StockReservationsController {
  constructor(private readonly database: Database) {}

  @Get()
  async list(@Req() { staff }: SessionRequest,@Param('locationId') raw: unknown,@Query() values: unknown) {
    requirePermission(staff,'inventory.read');
    const location = validate(canonicalId,raw);
    const filter = validate(queries,values);
    await requireWarehouse(this.database,staff,location);
    if (filter.workshopOrderId) {
      requirePermission(staff,'workshop.appointments.read');
      requirePermission(staff,'locations.all');
    }
    const { rows } = await this.database.pool.query(
      `WITH projection AS (
        SELECT r.id,r.variant_id AS "variantId",v.sku,p.name AS product,r.quantity,r.reference,
          CASE WHEN r.status='held' AND r.expires_at<=statement_timestamp() THEN 'expired' ELSE r.status END AS status,
          r.expires_at AS "expiresAt",r.created_at AS "createdAt",a.display_name AS "createdBy",r.settled_at AS "settledAt",
          b.display_name AS "settledBy",r.movement_id AS "movementId"
        FROM stock_reservations r JOIN product_variants v ON v.id=r.variant_id JOIN products p ON p.id=v.product_id
        JOIN staff_accounts a ON a.id=r.created_by LEFT JOIN staff_accounts b ON b.id=r.settled_by
        WHERE r.location_id=$1 AND ($5::uuid IS NULL OR r.workshop_order_id=$5)
      ) SELECT * FROM projection WHERE ($2::text IS NULL OR status=$2)
        ORDER BY "createdAt" DESC,id DESC LIMIT $3 OFFSET $4`,[location,filter.status ?? null,filter.limit+1,filter.offset,filter.workshopOrderId??null]);
    return page(rows,filter);
  }

  @Post()
  async hold(@Req() { staff }: SessionRequest,@Param('locationId') raw: unknown,@Body() payload: unknown) {
    requirePermission(staff,'inventory.adjust');
    const location = validate(canonicalId,raw);
    const input = validate(reserveStock,payload);
    await requireWarehouse(this.database,staff,location);
    if (input.workshopOrderId) {
      requirePermission(staff,'workshop.appointments.manage');
      requirePermission(staff,'locations.all');
    }
    return this.database.transaction(async connection => {
      if (input.workshopOrderId) {
        const order = await connection.query("SELECT 1 FROM workshop_orders WHERE id=$1 AND status IN ('open','in_progress') FOR UPDATE",[input.workshopOrderId]);
        if (!order.rowCount) throw new ConflictException('Open work order required');
      }
      const operational = await connection.query(`SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE v.id=$1 AND NOT (v.is_demo OR p.is_demo)`,[input.variantId]);
      if (!operational.rowCount) throw new NotFoundException('Operational variant not found');
      const physical = await lockStock(connection,location,input.variantId);
      const { rows: [prior] } = await connection.query<Existing>(`SELECT location_id AS location,variant_id AS variant,quantity,
        duration_minutes AS duration,reference,created_by AS actor,workshop_order_id AS "order" FROM stock_reservations WHERE id=$1`,[input.id]);
      if (prior) {
        if (prior.location === location && prior.variant === input.variantId && prior.quantity === input.quantity &&
            prior.duration === input.durationMinutes && prior.reference === input.reference && prior.actor === staff.id && prior.order === (input.workshopOrderId ?? null)) return { id: input.id };
        throw new ConflictException('Reservation identifier already used');
      }
      if (BigInt(physical) - await heldQuantity(connection,location,input.variantId) < BigInt(input.quantity))
        throw new ConflictException('Insufficient available stock');
      const inserted = await connection.query(`INSERT INTO stock_reservations (id,location_id,variant_id,quantity,duration_minutes,
        reference,created_by,expires_at,workshop_order_id) VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp()+($5::integer*interval '1 minute'),$8)
        ON CONFLICT(id) DO NOTHING`,[input.id,location,input.variantId,input.quantity,input.durationMinutes,input.reference,staff.id,input.workshopOrderId??null]);
      if (!inserted.rowCount) throw new ConflictException('Reservation identifier already used');
      await writeAudit(connection,staff.id,'inventory.reservation.hold',input.id);
      return { id: input.id };
    });
  }

  @Patch(':id')
  async settle(@Req() { staff }: SessionRequest,@Param('locationId') raw: unknown,@Param('id') rawId: unknown,@Body() payload: unknown) {
    requirePermission(staff,'inventory.adjust');
    const location = validate(canonicalId,raw);
    const id = validate(canonicalId,rawId);
    const { action } = validate(settleStock,payload);
    await requireWarehouse(this.database,staff,location);
    return commercialWrite(this.database,staff.id,'inventory.reservation.'+action,id,async connection => {
      const { rows: [entry] } = await connection.query<{ variant: string; order: string | null; requirement: string | null }>(
        'SELECT variant_id AS variant,workshop_order_id AS "order",workshop_requirement_id AS requirement FROM stock_reservations WHERE id=$1 AND location_id=$2',[id,location]);
      if (!entry) throw new NotFoundException('Reservation not found');
      if (entry.requirement) throw new ConflictException('Manage this issue from workshop parts');
      if (entry.order) {
        requirePermission(staff,'workshop.appointments.manage');
        requirePermission(staff,'locations.all');
      }
      const physical = await lockStock(connection,location,entry.variant);
      const { rows: [reservation] } = await connection.query<Pick<Existing,'status'|'expired'|'quantity'>>(
        `SELECT status,quantity,expires_at<=clock_timestamp() AS expired FROM stock_reservations WHERE id=$1 FOR UPDATE`,[id]);
      if (reservation.status !== 'held' || reservation.expired) throw new ConflictException('Reservation is no longer held');
      const consume = action === 'consume';
      if (consume && physical < reservation.quantity) throw new ConflictException('Insufficient physical stock');
      const movementId = consume ? await appendStockMovement(connection,{ location,variant: entry.variant,delta: -reservation.quantity,
        quantity: physical-reservation.quantity,reason:'Rezervare '+id,actor: staff.id }) : null;
      await connection.query(`UPDATE stock_reservations SET status=$2,settled_by=$3,settled_at=clock_timestamp(),movement_id=$4
        WHERE id=$1`,[id,consume ? 'consumed' : 'released',staff.id,movementId]);
      if (movementId) await writeAudit(connection,staff.id,'inventory.adjust',movementId);
      return { id };
    });
  }
}
