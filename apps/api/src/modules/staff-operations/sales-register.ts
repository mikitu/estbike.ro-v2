import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

const term = z.string().trim().max(120).regex(/^[^\x00]*$/).default('');
const day = z.iso.date().refine(value=>value.slice(0,4)>='1000');
const revision = z.number().int().positive();
const orderState = z.enum(['recorded','fulfilled','cancelled']);
const returnState = z.enum(['recorded','received','closed','cancelled']);
export const recordOrder = z.strictObject({ offerId:canonicalId,customerId:canonicalId.optional(),reference:label });
export const updateOrder = z.strictObject({ expectedRevision:revision,status:z.enum(['fulfilled','cancelled']) });
export const recordReturn = z.strictObject({ orderId:canonicalId,reason:label });
export const updateReturn = z.discriminatedUnion('status',[
  z.strictObject({ expectedRevision:revision,status:z.literal('received') }),
  z.strictObject({ expectedRevision:revision,status:z.literal('closed'),resolution:label }),
  z.strictObject({ expectedRevision:revision,status:z.literal('cancelled') }),
]);
export const orderRow = z.object({
  id:canonicalId,offerId:canonicalId,customerId:canonicalId.nullable(),reference:z.string(),customer:z.string(),currency:z.enum(['RON','EUR']),
  status:orderState,amountMinor:z.string(),revision,createdAt:z.iso.datetime(),returned:z.boolean(),
});
export const returnRow = z.object({
  id:canonicalId,orderId:canonicalId,orderReference:z.string(),reason:z.string(),status:returnState,resolution:z.string().nullable(),
  revision,createdAt:z.iso.datetime(),
});
export const salesSummary = z.object({
  currency:z.enum(['RON','EUR']),status:orderState,count:z.number().int(),amountMinor:z.string(),
});

@Controller('v1/staff/sales')
@UseGuards(SessionGuard)
export class SalesRegisterController {
  constructor(private readonly database:Database) {}

  @Get('orders')
  async orders(@Req() { staff }:SessionRequest,@Query() raw:unknown) {
    this.access(staff);
    const filter=validate(pageQuery.extend({ q:term,customerId:canonicalId.optional(),orderId:canonicalId.optional() }),raw);
    if (filter.customerId) requirePermission(staff,'customers.read');
    const { rows } = await this.database.pool.query(`SELECT o.id,o.offer_id AS "offerId",
      CASE WHEN $6 THEN o.customer_id END AS "customerId",o.reference,
      COALESCE(c.name,r.contact_name) AS customer,o.status,cfg.currency,cfg.amount_minor::text AS "amountMinor",o.revision,o.created_at AS "createdAt",
      EXISTS(SELECT 1 FROM commercial_returns x WHERE x.order_id=o.id) AS returned
      FROM commercial_orders o JOIN commercial_offers cfg ON cfg.id=o.offer_id JOIN requests r ON r.id=cfg.enquiry_id
      LEFT JOIN customers c ON c.id=o.customer_id AND $6
      WHERE ($1::uuid IS NULL OR o.customer_id=$1) AND ($2::uuid IS NULL OR o.id=$2)
        AND strpos(lower(concat_ws(' ',o.reference,COALESCE(c.name,r.contact_name))),lower($3))>0
      ORDER BY o.created_at DESC,o.id LIMIT $4 OFFSET $5`,[filter.customerId??null,filter.orderId??null,filter.q,
      filter.limit+1,filter.offset,staff.permissions.includes('customers.read')]);
    return page(rows,filter);
  }

  @Post('orders')
  createOrder(@Req() { staff }:SessionRequest,@Body() payload:unknown) {
    this.access(staff,true);
    const input=validate(recordOrder,payload);
    if (input.customerId) requirePermission(staff,'customers.read');
    const id=randomUUID();
    return commercialWrite(this.database,staff.id,'sales.order.record',id,async connection=>{
      const offer=await connection.query(`SELECT 1 FROM commercial_offers WHERE id=$1 AND status='accepted' FOR UPDATE`,[input.offerId]);
      if (!offer.rowCount) throw new ConflictException('Accepted offer required');
      await connection.query(`INSERT INTO commercial_orders(id,offer_id,customer_id,reference,created_by) VALUES ($1,$2,$3,$4,$5)`,
        [id,input.offerId,input.customerId??null,input.reference,staff.id]);
      return { id };
    });
  }

  @Patch('orders/:id')
  changeOrder(@Req() { staff }:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    this.access(staff,true);
    const id=validate(canonicalId,raw);
    const input=validate(updateOrder,payload);
    return commercialWrite(this.database,staff.id,'sales.order.'+input.status,id,async connection=>{
      const updated=await connection.query(`UPDATE commercial_orders SET status=$2,revision=revision+1,settled_at=clock_timestamp()
        WHERE id=$1 AND status='recorded' AND revision=$3`,[id,input.status,input.expectedRevision]);
      if (!updated.rowCount) throw new ConflictException('Open order revision changed');
      return { id };
    });
  }

  @Get('returns')
  async returns(@Req() { staff }:SessionRequest,@Query() raw:unknown) {
    this.access(staff);
    const filter=validate(pageQuery.extend({ q:term,orderId:canonicalId.optional() }),raw);
    const { rows }=await this.database.pool.query(`SELECT x.id,x.order_id AS "orderId",o.reference AS "orderReference",
      x.reason,x.status,x.resolution,x.revision,x.created_at AS "createdAt"
      FROM commercial_returns x JOIN commercial_orders o ON o.id=x.order_id
      WHERE ($1::uuid IS NULL OR o.id=$1) AND strpos(lower(concat_ws(' ',o.reference,x.reason)),lower($2))>0
      ORDER BY x.created_at DESC,x.id LIMIT $3 OFFSET $4`,[filter.orderId??null,filter.q,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Post('returns')
  createReturn(@Req() { staff }:SessionRequest,@Body() payload:unknown) {
    this.access(staff,true);
    const input=validate(recordReturn,payload);
    const id=randomUUID();
    return commercialWrite(this.database,staff.id,'sales.return.record',id,async connection=>{
      if (!(await connection.query("SELECT 1 FROM commercial_orders WHERE id=$1 AND status='fulfilled' FOR UPDATE",[input.orderId])).rowCount)
        throw new ConflictException('Fulfilled order required');
      await connection.query('INSERT INTO commercial_returns(id,order_id,reason,created_by) VALUES($1,$2,$3,$4)',[id,input.orderId,input.reason,staff.id]);
      return { id };
    });
  }

  @Patch('returns/:id')
  changeReturn(@Req() { staff }:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    this.access(staff,true);
    const id=validate(canonicalId,raw);
    const input=validate(updateReturn,payload);
    return commercialWrite(this.database,staff.id,'sales.return.'+input.status,id,async connection=>{
      const {rows:[current]}=await connection.query<{revision:number;status:string}>('SELECT revision,status FROM commercial_returns WHERE id=$1 FOR UPDATE',[id]);
      if (!current) throw new NotFoundException('Return not found');
      if (current.revision!==input.expectedRevision || (input.status==='closed'?current.status!=='received':current.status!=='recorded'))
        throw new ConflictException('Return revision or status is invalid');
      await connection.query('UPDATE commercial_returns SET status=$2,resolution=$3,revision=revision+1 WHERE id=$1',
        [id,input.status,input.status==='closed'?input.resolution:null]);
      return { id };
    });
  }

  @Get('performance')
  async performance(@Req() { staff }:SessionRequest,@Query() raw:unknown) {
    this.access(staff);
    requirePermission(staff,'reports.read');
    const filter=validate(pageQuery.extend({ from:day,to:day })
      .refine(value=>Date.parse(value.to)>=Date.parse(value.from) && Date.parse(value.to)-Date.parse(value.from)<=366*86400000),raw);
    const { rows }=await this.database.pool.query(`SELECT a.currency,o.status,count(*)::int AS count,sum(a.amount_minor)::text AS "amountMinor"
      FROM commercial_orders o JOIN commercial_offers a ON a.id=o.offer_id
      WHERE o.created_at >= ($1::date::timestamp AT TIME ZONE 'Europe/Bucharest')
       AND o.created_at < (($2::date+1)::timestamp AT TIME ZONE 'Europe/Bucharest')
      GROUP BY a.currency,o.status ORDER BY a.currency,o.status LIMIT $3 OFFSET $4`,
    [filter.from,filter.to,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  private access(staff:SessionRequest['staff'],write=false) {
    requirePermission(staff,'sales.enquiries.read');
    if (write) requirePermission(staff,'sales.enquiries.update');
  }
}
