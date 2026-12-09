import { Controller, Get, Global, Module, ServiceUnavailableException } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { migrationFiles } from './migrations';
import { Database } from './database';

@Controller('health')
class HealthController {
  constructor(private readonly database: Database) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get()
  async legacyReady() {
    try {
      await this.database.pool.query(
        `SELECT 1 FROM requests
         LEFT JOIN quote_requests ON quote_requests.request_id = requests.id
         LEFT JOIN service_requests ON service_requests.request_id = requests.id
         LEFT JOIN request_status_history ON request_status_history.request_id = requests.id LIMIT 0`,
      );
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
  }
  @Get('ready')
  async ready() {
    try {
      const [files, { rows }] = await Promise.all([
        migrationFiles(), this.database.pool.query<QueryResultRow & { name: string }>('SELECT name FROM schema_migrations'),
      ]);
      const applied = new Set(rows.map(row => row.name));
      if (!files.length || files.some(file => !applied.has(file))) {
        throw new Error('Migrations pending');
      }
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
  }
}

@Global()
@Module({ controllers: [HealthController], providers: [{ provide: Database, useFactory: () => Database.create() }], exports: [Database] })
export class CoreModule {}
