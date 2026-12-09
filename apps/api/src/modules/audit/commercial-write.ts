import type { PoolClient } from 'pg';
import { rethrowWrite } from '../../core/commercial';
import type { Database } from '../../core/database';
import { writeAudit } from './audit';

export function commercialWrite<T>(
  database: Database,
  actor: string,
  action: string,
  resourceId: string,
  save: (connection: PoolClient) => Promise<T>,
) {
  return database.transaction(async connection => {
    try {
      const result = await save(connection);
      await writeAudit(connection, actor, action, resourceId);
      return result;
    } catch (error) {
      return rethrowWrite(error);
    }
  });
}
