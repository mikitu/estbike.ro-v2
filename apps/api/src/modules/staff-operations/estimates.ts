import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

const values = { currency:z.enum(['RON','EUR']),netMinor:z.string().regex(/^[1-9]\d{0,14}$/),
  vatBasisPoints:z.number().int().min(0).max(10000),taxReference:label,scope:z.string().trim().min(1).max(2000) };
const revision = z.number().int().positive();
export const estimateCreate = z.strictObject({ orderId:canonicalId,...values });
export const estimateUpdate = z.discriminatedUnion('type',[
  z.strictObject({ type:z.literal('edit'),expectedRevision:revision,...values }),
  z.strictObject({ type:z.literal('issue'),expectedRevision:revision }),
  z.strictObject({ type:z.literal('accept'),expectedRevision:revision,reference:label }),
  z.strictObject({ type:z.literal('withdraw'),expectedRevision:revision }),
]);
export const estimateRow = z.object({
  ...values,id:canonicalId,orderId:canonicalId,status:z.enum(['draft','issued','accepted','withdrawn']),revision,
  grossMinor:z.string(),acceptanceReference:z.string().nullable(),createdAt:z.iso.datetime(),
});

@Controller('v1/staff/workshop/estimates')
@UseGuards(SessionGuard)
export class EstimatesController {
  constructor(private readonly database:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    this.access(staff);
    const filter=validate(pageQuery.extend({ orderId:canonicalId.optional() }),query);
    const {rows}=await this.database.pool.query(`SELECT e.id,e.order_id AS "orderId",e.currency,e.net_minor::text AS "netMinor",
      round(e.net_minor::numeric*(10000+e.vat_basis_points)/10000)::text AS "grossMinor",e.vat_basis_points AS "vatBasisPoints",
      e.tax_reference AS "taxReference",e.scope,e.status,e.acceptance_reference AS "acceptanceReference",e.revision,e.created_at AS "createdAt"
      FROM workshop_estimates e WHERE ($1::uuid IS NULL OR e.order_id=$1)
      ORDER BY e.created_at DESC,e.id LIMIT $2 OFFSET $3`,[filter.orderId??null,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Post()
  create(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    this.access(staff,true);
    const input=validate(estimateCreate,payload);
    const id=randomUUID();
    return commercialWrite(this.database,staff.id,'workshop.estimate.create',id,async connection=>{
      const order=await connection.query("SELECT 1 FROM workshop_orders WHERE id=$1 AND status IN ('open','in_progress') FOR UPDATE",[input.orderId]);
      if (!order.rowCount) throw new ConflictException('Open work order required');
      await connection.query(`INSERT INTO workshop_estimates(id,order_id,currency,net_minor,vat_basis_points,tax_reference,scope,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[id,input.orderId,input.currency,input.netMinor,input.vatBasisPoints,input.taxReference,input.scope,staff.id]);
      return {id};
    });
  }

  @Patch(':id')
  update(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    this.access(staff,true);
    const id=validate(canonicalId,raw);
    const input=validate(estimateUpdate,payload);
    return commercialWrite(this.database,staff.id,'workshop.estimate.'+input.type,id,async connection=>{
      const {rows:[current]}=await connection.query<{status:string;revision:number;orderStatus:string;structured:boolean}>(`SELECT e.status,e.revision,e.structured,o.status AS "orderStatus"
        FROM workshop_estimates e JOIN workshop_orders o ON o.id=e.order_id WHERE e.id=$1 FOR UPDATE OF e,o`,[id]);
      if (!current) throw new NotFoundException('Estimate not found');
      if (current.revision!==input.expectedRevision||!['open','in_progress'].includes(current.orderStatus))
        throw new ConflictException('Estimate revision or parent order changed');
      if (current.structured) throw new ConflictException('Use the line-based quotation workspace');
      if (input.type==='edit') {
        if (current.status!=='draft') throw new ConflictException('Editable estimate required');
        await connection.query(`UPDATE workshop_estimates SET currency=$2,net_minor=$3,vat_basis_points=$4,tax_reference=$5,scope=$6,
         revision=revision+1 WHERE id=$1`,[id,input.currency,input.netMinor,input.vatBasisPoints,input.taxReference,input.scope]);
      } else {
        const allowed=input.type==='issue'?current.status==='draft':input.type==='accept'?current.status==='issued':['draft','issued'].includes(current.status);
        if (!allowed) throw new ConflictException('Invalid estimate transition');
        const next=input.type==='issue'?'issued':input.type==='accept'?'accepted':'withdrawn';
        await connection.query('UPDATE workshop_estimates SET status=$2,acceptance_reference=$3,revision=revision+1 WHERE id=$1',
          [id,next,input.type==='accept'?input.reference:null]);
      }
      return {id};
    });
  }

  private access(staff:SessionRequest['staff'],write=false) {
    requirePermission(staff,'locations.all');
    requirePermission(staff,write?'workshop.appointments.manage':'workshop.appointments.read');
  }
}
