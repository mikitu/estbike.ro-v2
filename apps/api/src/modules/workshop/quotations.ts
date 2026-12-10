import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Patch,Post,Query,Req,UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import { jobAccess,jobReference,lockJob } from './jobs';
import * as c from './jobs-contract';

const parse=(id:unknown)=>validate(canonicalId,id);
const net=`round(x.quantity_thousandths::numeric*x.unit_minor*(10000-x.discount_basis_points)/10000000)`;
const vat=(value:string)=>`round(${value}*x.vat_basis_points/10000)`;
const previousTax='round(e.net_minor::numeric*e.vat_basis_points/10000)';
const currentDay=`(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date`;
const projection=`SELECT e.id,o.id AS "orderId",o.appointment_id AS "appointmentId",
  'DV-'||lpad(e.reference_number::text,greatest(6,length(e.reference_number::text)),'0') AS reference,${jobReference} AS "orderReference",
  e.version_number AS "versionNumber",e.revision,e.currency,e.scope,e.status,to_char(e.valid_until,'YYYY-MM-DD') AS "validUntil",
  (e.on_hold OR (e.status IN ('draft','issued') AND e.valid_until<${currentDay}) OR e.status='rejected') IS TRUE AS attention,
  e.structured,e.on_hold AS "onHold",r.contact_name AS client,s.manufacturer,s.model,l.name AS location,o.location_id AS "locationId",
  e.created_at AS "createdAt",e.accepted_at AS "acceptedAt",e.acceptance_reference AS "acceptanceReference",
  e.approval_method AS "approvalMethod",e.predecessor_id AS "predecessorId",
  (CASE WHEN e.structured THEN amount.net ELSE e.net_minor END)::text AS "netMinor",
  (CASE WHEN e.structured THEN amount.tax ELSE ${previousTax} END)::text AS "vatMinor",
  (CASE WHEN e.structured THEN amount.net+amount.tax ELSE e.net_minor+${previousTax} END)::text AS "grossMinor",
  CASE WHEN e.structured THEN amount.labour::text END AS "labourMinor",
  CASE WHEN e.structured THEN amount.parts::text END AS "partsMinor"
  FROM workshop_estimates e JOIN workshop_orders o ON o.id=e.order_id JOIN business_locations l ON l.id=o.location_id
  JOIN service_requests s ON s.request_id=o.appointment_id JOIN requests r ON r.id=s.request_id
  CROSS JOIN LATERAL(SELECT coalesce(sum(${net}),0) AS net,coalesce(sum(${vat(net)}),0) AS tax,
    coalesce(sum(${net}) FILTER(WHERE x.kind='labour'),0) AS labour,coalesce(sum(${net}) FILTER(WHERE x.kind IN ('part','consumable')),0) AS parts
    FROM workshop_estimate_lines x WHERE x.estimate_id=e.id) amount`;

@Controller('v1/staff/workshop/quotations')
@UseGuards(SessionGuard)
export class WorkshopQuotationsController {
  constructor(private readonly db:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    jobAccess(staff);
    const q=validate(c.quotationFilters,query);
    const {rows:[value]}=await this.db.pool.query(`WITH base AS MATERIALIZED (${projection}),scope AS (
      SELECT * FROM base WHERE ($1::uuid IS NULL OR "orderId"=$1) AND ($2::uuid IS NULL OR "locationId"=$2)
      AND ($3::text IS NULL OR currency=$3)),filtered AS (SELECT * FROM scope WHERE ($4::text IS NULL OR status=$4)
      AND (NOT $5 OR attention) AND ($6::text IS NULL OR strpos(lower(concat_ws(' ',reference,"orderReference",client,manufacturer,model,scope)),lower($6))>0)),
      records AS (SELECT * FROM filtered ORDER BY "createdAt" DESC,id LIMIT $7 OFFSET $8)
      SELECT coalesce((SELECT jsonb_agg(to_jsonb(records) ORDER BY "createdAt" DESC,id) FROM records),'[]') AS items,
        (SELECT count(*)::int FROM filtered) AS total,
        (SELECT jsonb_build_object('draft',count(*) FILTER(WHERE status='draft'),'pending',count(*) FILTER(WHERE status='issued' AND NOT attention),
          'accepted',count(*) FILTER(WHERE status='accepted'),'attention',count(*) FILTER(WHERE attention),
          'acceptedValue',coalesce((SELECT jsonb_agg(s ORDER BY currency) FROM (
            SELECT a.currency,sum(a."grossMinor"::numeric)::text AS "amountMinor" FROM scope a
            WHERE status='accepted' AND NOT EXISTS(SELECT 1 FROM workshop_estimates e WHERE e.status='accepted'
              AND e.reference_number=(SELECT reference_number FROM workshop_estimates x WHERE x.id=a.id) AND e.version_number>a."versionNumber")
            GROUP BY a.currency) s),'[]')) FROM scope) AS summary`,
    [q.orderId??null,q.locationId??null,q.currency??null,q.status??null,q.attention==='yes',q.q??null,q.limit,q.offset]);
    return {...value,limit:q.limit,offset:q.offset,hasMore:q.offset+q.limit<value.total};
  }
  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') id:unknown) {
    jobAccess(staff);
    const {rows:[record]}=await this.db.pool.query(projection+' WHERE e.id=$1',[parse(id)]);
    if (!record) throw new NotFoundException();
    return record;
  }
  @Post()
  create(@Req() {staff}:SessionRequest,@Body() body:unknown) {
    jobAccess(staff,true);
    const input=validate(c.quotationNew,body),id=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.quotation.create',id,async db=>{
      open(await lockJob(db,input.orderId));
      await db.query(`INSERT INTO workshop_estimates(id,order_id,currency,scope,valid_until,structured,net_minor,vat_basis_points,tax_reference,created_by)
        VALUES($1,$2,$3,$4,$5,true,0,0,'Conform pozițiilor devizului',$6)`,[id,input.orderId,input.currency,input.scope,input.validUntil,staff.id]);
      return {id,revision:1};
    });
  }
  @Patch(':id')
  edit(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=parse(raw),input=validate(c.quotationEdit,body);
    return commercialWrite(this.db,staff.id,'workshop.quotation.terms',id,async db=>{
      const current=await draft(db,id,input.expectedRevision);
      if (input.currency!==current.currency&&(await db.query('SELECT 1 FROM workshop_estimate_lines WHERE estimate_id=$1 LIMIT 1',[id])).rowCount)
        throw new ConflictException('Remove priced lines before changing currency');
      await db.query('UPDATE workshop_estimates SET currency=$2,scope=$3,valid_until=$4 WHERE id=$1',[id,input.currency,input.scope,input.validUntil]);
      return touch(db,id);
    });
  }
  @Get(':id/lines')
  async lines(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    jobAccess(staff);
    const id=parse(raw),f=validate(pageQuery,query);
    const {rows}=await this.db.pool.query(`SELECT x.id,x.kind,x.sku_id AS "skuId",s.sku,x.operation_id AS "operationId",x.description,
      x.quantity_thousandths AS quantity,x.unit_minor::text AS "unitMinor",x.discount_basis_points AS discount,x.vat_basis_points AS vat,
      x.tax_reference AS "taxReference",x.price_reference AS "priceReference",${net}::text AS "netMinor",
      ${vat(net)}::text AS "vatMinor",(${net}+${vat(net)})::text AS "grossMinor"
      FROM workshop_estimate_lines x LEFT JOIN product_variants s ON s.id=x.sku_id WHERE x.estimate_id=$1 ORDER BY x.kind,x.id LIMIT $2 OFFSET $3`,
    [id,f.limit+1,f.offset]);
    return page(rows,f);
  }
  @Post(':id/lines')
  line(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=parse(raw),input=validate(c.quotationLine,body);
    return commercialWrite(this.db,staff.id,'workshop.quotation.line',id,async db=>{
      const current=await draft(db,id,input.expectedRevision);
      if (input.operationId&&(input.kind!=='labour'||!(await db.query('SELECT 1 FROM workshop_job_operations WHERE id=$1 AND order_id=$2',
        [input.operationId,current.order_id])).rowCount)) throw new BadRequestException('Invalid workshop operation');
      if (input.skuId) {
        requirePermission(staff,'products.read');
        if (!['part','consumable'].includes(input.kind)||!(await db.query(`SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id
          WHERE v.id=$1 AND NOT(v.is_demo OR p.is_demo)`,[input.skuId])).rowCount) throw new BadRequestException('Invalid part SKU');
      }
      const values=[input.id??randomUUID(),id,input.kind,input.skuId,input.operationId,input.description,input.quantity,input.unitMinor,
        input.discount,input.vat,input.taxReference,input.priceReference];
      if (input.id) {
        if (!(await db.query(`UPDATE workshop_estimate_lines SET kind=$3,sku_id=$4,operation_id=$5,description=$6,quantity_thousandths=$7,
          unit_minor=$8,discount_basis_points=$9,vat_basis_points=$10,tax_reference=$11,price_reference=$12 WHERE id=$1 AND estimate_id=$2`,values)).rowCount)
          throw new NotFoundException();
      } else {
        if ((await db.query('SELECT 1 FROM workshop_estimate_lines WHERE estimate_id=$1 OFFSET 99 LIMIT 1',[id])).rowCount)
          throw new BadRequestException('A quotation is limited to 100 lines');
        await db.query(`INSERT INTO workshop_estimate_lines(id,estimate_id,kind,sku_id,operation_id,description,quantity_thousandths,
          unit_minor,discount_basis_points,vat_basis_points,tax_reference,price_reference) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,values);
      }
      return touch(db,id);
    });
  }
  @Patch(':id/lines/:lineId')
  remove(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('lineId') rawLine:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=parse(raw),lineId=parse(rawLine),input=validate(c.quotationRemoveLine,body);
    return commercialWrite(this.db,staff.id,'workshop.quotation.line_remove',id,async db=>{
      await draft(db,id,input.expectedRevision);
      if (!(await db.query('DELETE FROM workshop_estimate_lines WHERE estimate_id=$1 AND id=$2',[id,lineId])).rowCount)
        throw new NotFoundException();
      return touch(db,id);
    });
  }
  @Patch(':id/lifecycle')
  change(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=parse(raw),input=validate(c.quotationState,body);
    return commercialWrite(this.db,staff.id,'workshop.quotation.'+input.action,id,async db=>{
      const record=await lockEstimate(db,id,input.expectedRevision);
      const expired=record.valid_until&&new Date(record.valid_until).toISOString().slice(0,10)<
        new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Bucharest'}).format(new Date());
      switch(input.action) {
        case 'revision': {
          if (record.status==='draft') throw new ConflictException('Edit the current draft');
          if ((await db.query('SELECT 1 FROM workshop_estimates WHERE reference_number=$1 AND version_number>$2',
            [record.reference_number,record.version_number])).rowCount) throw new ConflictException('A newer revision already exists');
          const next=randomUUID();
          await db.query(`INSERT INTO workshop_estimates(id,order_id,currency,scope,structured,net_minor,vat_basis_points,tax_reference,
            created_by,predecessor_id,reference_number,version_number) SELECT $1,order_id,currency,scope,true,0,0,'Conform pozițiilor devizului',$2,id,
            reference_number,version_number+1 FROM workshop_estimates WHERE id=$3`,[next,staff.id,id]);
          const {rows}=await db.query('SELECT * FROM workshop_estimate_lines WHERE estimate_id=$1',[id]);
          for (const line of rows) await db.query(`INSERT INTO workshop_estimate_lines(id,estimate_id,kind,sku_id,operation_id,description,
            quantity_thousandths,unit_minor,discount_basis_points,vat_basis_points,tax_reference,price_reference)
            VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,[randomUUID(),next,line.kind,line.sku_id,line.operation_id,line.description,
            line.quantity_thousandths,line.unit_minor,line.discount_basis_points,line.vat_basis_points,line.tax_reference,line.price_reference]);
          return {id:next,revision:1};
        }
        case 'issue': {
          if (record.status!=='draft'||record.on_hold||expired) throw new ConflictException('A valid draft is required');
          if (record.structured) {
            const {rows:[line]}=await db.query(`SELECT sum(${net})::text AS total FROM workshop_estimate_lines x WHERE estimate_id=$1`,[id]);
            if (!line.total||BigInt(line.total)<=0n) throw new BadRequestException('Add priced quotation lines with recorded tax bases');
            await db.query('UPDATE workshop_estimates SET net_minor=$2 WHERE id=$1',[id,line.total]);
          }
          await db.query("UPDATE workshop_estimates SET status='issued',issued_at=clock_timestamp() WHERE id=$1",[id]);
          break;
        }
        case 'accept':
          if (record.status!=='issued'||record.on_hold||expired||!input.reference||!input.method)
            throw new ConflictException('Record evidence of acceptance of the active quotation');
          if ((await db.query("SELECT 1 FROM workshop_estimates WHERE reference_number=$1 AND version_number>$2 AND status<>'withdrawn'",
            [record.reference_number,record.version_number])).rowCount) throw new ConflictException('Use the current quotation revision');
          await db.query(`UPDATE workshop_estimates SET status='accepted',acceptance_reference=$2,approval_method=$3,
            accepted_at=clock_timestamp() WHERE id=$1`,[id,input.reference,input.method]);
          break;
        case 'reject':
          if (record.status!=='issued'||!input.reason) throw new ConflictException('Record the rejection reason');
          await db.query("UPDATE workshop_estimates SET status='rejected',rejection_reason=$2 WHERE id=$1",[id,input.reason]);
          break;
        case 'withdraw':
          if (!['draft','issued'].includes(record.status)) throw new ConflictException('Only a draft or issued quotation can be withdrawn');
          await db.query("UPDATE workshop_estimates SET status='withdrawn' WHERE id=$1",[id]);
          break;
        case 'hold': case 'resume':
          if (!['draft','issued'].includes(record.status)) throw new ConflictException('Only open quotations can be held');
          await db.query('UPDATE workshop_estimates SET on_hold=$2 WHERE id=$1',[id,input.action==='hold']);
      }
      return touch(db,id);
    });
  }
  @Get(':id/history')
  async history(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    jobAccess(staff);
    const id=parse(raw),f=validate(pageQuery,query);
    const {rows}=await this.db.pool.query(projection+` WHERE e.reference_number=(SELECT reference_number FROM workshop_estimates WHERE id=$1)
      ORDER BY e.version_number DESC LIMIT $2 OFFSET $3`,[id,f.limit+1,f.offset]);
    return page(rows,f);
  }
}
async function lockEstimate(db:PoolClient,id:string,expected:number) {
  const {rows:[identity]}=await db.query('SELECT order_id FROM workshop_estimates WHERE id=$1',[id]);
  if (!identity) throw new NotFoundException();
  open(await lockJob(db,identity.order_id));
  const {rows:[record]}=await db.query('SELECT * FROM workshop_estimates WHERE id=$1 FOR UPDATE',[id]);
  if (record.revision!==expected) throw new ConflictException('Quotation revision changed');
  return record;
}
async function draft(db:PoolClient,id:string,expected:number) {
  const record=await lockEstimate(db,id,expected);
  if (record.status!=='draft'||!record.structured) throw new ConflictException('Editable structured draft required');
  return record;
}
function open(job:{status:string}) {
  if (!['open','in_progress'].includes(job.status)) throw new ConflictException('Open work order required');
}
async function touch(db:PoolClient,id:string) {
  const {rows:[result]}=await db.query('UPDATE workshop_estimates SET revision=revision+1 WHERE id=$1 RETURNING id,revision',[id]);
  return result;
}
