import { randomUUID } from 'node:crypto';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { demoContentEnabled } from '../../core/config';
import type { Database } from '../../core/database';
import type { StaffPrincipal } from '../identity/session.guard';

export async function requireWarehouse(database: Database,staff: StaffPrincipal,id: string) {
  const { rowCount } = await database.pool.query(`SELECT 1 FROM business_locations l
    WHERE l.id=$1 AND l.active AND (NOT l.is_demo OR $4) AND l.capabilities @> '["warehouse"]'::jsonb
     AND ($2 OR EXISTS(SELECT 1 FROM staff_location_assignments a WHERE a.location_id=l.id AND a.staff_id=$3))`,
  [id,staff.permissions.includes('locations.all'),staff.id,demoContentEnabled()]);
  if (!rowCount) throw new ForbiddenException('Warehouse access required');
}

export async function lockStock(connection: PoolClient,location: string,variant: string) {
  const { rows: [row] } = await connection.query<{ quantity: number }>(
    'SELECT physical_quantity AS quantity FROM stock_records WHERE location_id=$1 AND variant_id=$2 FOR UPDATE',[location,variant]);
  if (!row) throw new ConflictException('Warehouse has no recorded stock for this variant');
  return row.quantity;
}

export async function heldQuantity(connection: PoolClient,location: string,variant: string) {
  const { rows: [row] } = await connection.query<{ quantity: string }>(`SELECT COALESCE(sum(quantity),0)::text AS quantity
    FROM stock_reservations WHERE location_id=$1 AND variant_id=$2 AND status='held' AND expires_at>clock_timestamp()`,
  [location,variant]);
  return BigInt(row.quantity);
}

export async function appendStockMovement(connection: PoolClient,input: {
  id?: string; location: string; variant: string; delta: number; quantity: number; reason: string; actor: string;
}) {
  const { location,variant,delta,quantity,reason,actor,id = randomUUID() } = input;
  await connection.query('UPDATE stock_records SET physical_quantity=$1 WHERE location_id=$2 AND variant_id=$3',[quantity,location,variant]);
  await connection.query(`INSERT INTO stock_movements (id,location_id,variant_id,delta,physical_after,reason,recorded_by,recorded_at)
     VALUES($1,$2,$3,$4,$5,$6,$7,GREATEST(clock_timestamp(),COALESCE((
       SELECT max(recorded_at)+interval '1 millisecond' FROM stock_movements WHERE location_id=$2 AND variant_id=$3
     ),'-infinity'::timestamptz)))`,[id,location,variant,delta,quantity,reason,actor]);
  return id;
}
