import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { currentRequestId } from '../../core/http';

export async function writeAudit(connection: PoolClient, actorId: string | null, action: string, resourceId: string, source: 'staff' | 'checkout' = 'staff', changes?: Record<string, unknown>) {
  await connection.query(
    `INSERT INTO audit_events (id, actor_id, action, resource_id, request_id, recorded_at, source, change_summary)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [randomUUID(), actorId, action, resourceId, currentRequestId() ?? null, new Date(), source, changes ? JSON.stringify(changes) : null],
  );
}
