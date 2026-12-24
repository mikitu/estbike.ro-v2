import { Controller, Get, Injectable, Module, NotFoundException, Param, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { page, pageQuery, type PageQuery } from '../../core/commercial';
import { developmentDemoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

const collectionName = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const sourceKey = z.string().min(1).max(400);

@Injectable()
class DemoContent {
  constructor(private readonly database: Database) {}

  async collections(staff: boolean) {
    this.requireDevelopment();
    const { rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT c.name, c.audience, c.sources, count(r.source_key)::int AS count, true AS "isDemo"
       FROM frontend_demo_collections c LEFT JOIN frontend_demo_records r ON r.collection = c.name
       WHERE ($1::boolean OR c.audience = 'public') GROUP BY c.name ORDER BY c.name`, [staff],
    );
    return { items: rows };
  }

  async list(collection: string, pagination: PageQuery, staff: boolean) {
    await this.requireCollection(collection, staff);
    const { rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT source_key AS key, source_file AS source, ordinal, payload, canonical_id AS "canonicalId", is_demo AS "isDemo"
       FROM frontend_demo_records WHERE collection = $1 ORDER BY ordinal, source_key LIMIT $2 OFFSET $3`,
      [collection, pagination.limit + 1, pagination.offset],
    );
    return page(rows, pagination);
  }

  async detail(collection: string, key: string, staff: boolean) {
    await this.requireCollection(collection, staff);
    const { rows: [record] } = await this.database.pool.query<QueryResultRow>(
      `SELECT source_key AS key, source_file AS source, ordinal, payload, canonical_id AS "canonicalId", is_demo AS "isDemo"
       FROM frontend_demo_records WHERE collection = $1 AND source_key = $2`, [collection, key],
    );
    if (!record) throw new NotFoundException('Demonstration record not found');
    return record;
  }

  private async requireCollection(name: string, staff: boolean) {
    this.requireDevelopment();
    const { rowCount } = await this.database.pool.query(
      "SELECT 1 FROM frontend_demo_collections WHERE name = $1 AND ($2::boolean OR audience = 'public')", [name, staff],
    );
    if (!rowCount) throw new NotFoundException('Demonstration collection not found');
  }

  private requireDevelopment() {
    if (!developmentDemoContentEnabled()) throw new NotFoundException('Demonstration content unavailable');
  }
}

@Controller('v1/public/demo-content')
class PublicDemoContentController {
  constructor(private readonly demo: DemoContent) {}

  @Get()
  collections() {
    return this.demo.collections(false);
  }

  @Get(':collection')
  list(@Param('collection') collection: unknown, @Query() query: unknown) {
    return this.demo.list(validate(collectionName, collection), validate(pageQuery, query), false);
  }

  @Get(':collection/:key')
  detail(@Param('collection') collection: unknown, @Param('key') key: unknown) {
    return this.demo.detail(validate(collectionName, collection), validate(sourceKey, key), false);
  }
}

@Controller('v1/staff/demo-content')
@UseGuards(SessionGuard)
class StaffDemoContentController {
  constructor(private readonly demo: DemoContent) {}

  @Get()
  collections(@Req() { staff }: SessionRequest) {
    requirePermission(staff, 'catalogue.bootstrap.read');
    return this.demo.collections(true);
  }

  @Get(':collection')
  list(@Req() { staff }: SessionRequest, @Param('collection') collection: unknown, @Query() query: unknown) {
    requirePermission(staff, 'catalogue.bootstrap.read');
    return this.demo.list(validate(collectionName, collection), validate(pageQuery, query), true);
  }

  @Get(':collection/:key')
  detail(@Req() { staff }: SessionRequest, @Param('collection') collection: unknown, @Param('key') key: unknown) {
    requirePermission(staff, 'catalogue.bootstrap.read');
    return this.demo.detail(validate(collectionName, collection), validate(sourceKey, key), true);
  }
}

@Module({
  imports: [IdentityModule],
  providers: [DemoContent],
  controllers: [PublicDemoContentController, StaffDemoContentController],
})
export class DemoContentModule {}
