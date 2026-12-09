import { randomUUID } from 'node:crypto';
import { Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery, type PageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

export const customerBody = z.strictObject({
  name: label,
  email: z.email().max(254).optional(),
  phone: z.string().max(25).regex(/^\+?[\d ().-]+$/)
    .refine(phone => /^\+?\d{7,15}$/.test(phone.replace(/[ ().-]/g, ''))).optional(),
}).refine(value => value.email || value.phone, 'A contact method is required');

@Injectable()
class CustomersRepository {
  constructor(private readonly database: Database) {}

  async list(pagination: PageQuery) {
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      'SELECT id, name, email, phone, created_at AS "createdAt" FROM customers ORDER BY name, id LIMIT $1 OFFSET $2',
      [pagination.limit + 1, pagination.offset],
    );
    return page(rows, pagination);
  }

  async detail(id: string) {
    const { rows: [customer] } = await this.database.pool.query<QueryResultRow>(
      'SELECT id, name, email, phone, created_at AS "createdAt" FROM customers WHERE id = $1', [id],
    );
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async create(actor: string, input: z.infer<typeof customerBody>) {
    const customer = { id: randomUUID(), name: input.name, email: input.email ?? null,
      phone: input.phone ?? null, createdAt: new Date() };
    await this.database.transaction(async connection => {
      await connection.query('INSERT INTO customers (id, name, email, phone, created_at) VALUES ($1, $2, $3, $4, $5)',
        [customer.id, customer.name, customer.email, customer.phone, customer.createdAt]);
      await writeAudit(connection, actor, 'customers.create', customer.id);
    });
    return customer;
  }
}
@Controller('v1/staff/customers')
@UseGuards(SessionGuard)
class CustomersController {
  constructor(private readonly customers: CustomersRepository) {}

  @Get()
  list(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'customers.read');
    return this.customers.list(validate(pageQuery, query));
  }

  @Get(':id')
  detail(@Req() { staff }: SessionRequest, @Param('id') value: unknown) {
    requirePermission(staff, 'customers.read');
    return this.customers.detail(validate(canonicalId, value));
  }

  @Post()
  create(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'customers.manage');
    return this.customers.create(staff.id, validate(customerBody, body));
  }
}

@Module({ imports: [IdentityModule], providers: [CustomersRepository], controllers: [CustomersController] })
export class CustomersModule {}
