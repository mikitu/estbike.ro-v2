import { randomUUID } from 'node:crypto';
import {BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Patch,Post,Query,Req,UseGuards} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { writeAudit } from '../audit/audit';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import { appendStockMovement,heldQuantity,lockStock,requireWarehouse } from '../inventory/warehouse-stock';
import { jobAccess,jobReference,lockJob } from './jobs';
import * as c from './parts-contract';

const key=(id:unknown)=>validate(canonicalId,id);
const projection=`SELECT r.id,r.order_id AS "orderId",CASE WHEN o.id IS NOT NULL THEN ${jobReference} END AS "orderReference",
  r.workshop_id AS "workshopId",l.name AS workshop,r.variant_id AS "variantId",p.id AS "productId",v.sku,v.gtin,r.title,
  r.quantity,r.note,r.created_at AS "createdAt",(r.cancelled_at IS NOT NULL) AS cancelled,
  coalesce(h.total,0)::int AS held,coalesce(i.total,0)::int AS issued,coalesce(i.used,0)::int AS consumed,
  greatest(r.quantity-coalesce(h.total,0)-coalesce(i.total,0)-coalesce(i.used,0),0)::int AS shortage,
  CASE WHEN sr.physical_quantity IS NOT NULL THEN greatest(sr.physical_quantity-coalesce(a.total,0),0)::int END AS available,
  cw.warehouse_id AS "warehouseId",w.name AS warehouse
  FROM workshop_part_requirements r JOIN business_locations l ON l.id=r.workshop_id
  LEFT JOIN workshop_orders o ON o.id=r.order_id LEFT JOIN product_variants v ON v.id=r.variant_id LEFT JOIN products p ON p.id=v.product_id
  LEFT JOIN workshop_consumption_warehouses cw ON cw.workshop_id=l.id LEFT JOIN business_locations w ON w.id=cw.warehouse_id
  LEFT JOIN stock_records sr ON sr.variant_id=r.variant_id AND sr.location_id=w.id
  LEFT JOIN LATERAL(SELECT sum(s.quantity) AS total FROM stock_reservations s WHERE s.workshop_requirement_id=r.id
    AND s.status='held' AND s.expires_at>clock_timestamp()) h ON true
  LEFT JOIN LATERAL(SELECT sum(s.quantity) AS total FROM stock_reservations s WHERE s.variant_id=r.variant_id AND s.location_id=w.id
    AND s.status='held' AND s.expires_at>clock_timestamp()) a ON true
  LEFT JOIN LATERAL(SELECT sum(issue.quantity-coalesce(d.total,0)) AS total,coalesce(sum(d.used),0) AS used FROM workshop_part_issues issue
    LEFT JOIN LATERAL(SELECT sum(x.quantity) AS total,sum(x.quantity) FILTER(WHERE x.kind='consumed') AS used
      FROM workshop_part_dispositions x WHERE x.issue_id=issue.id) d ON true WHERE issue.requirement_id=r.id) i ON true`;

@Controller('v1/staff/workshop/parts')
@UseGuards(SessionGuard)
export class WorkshopPartsController {
  constructor(private readonly db:Database) {}
  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    jobAccess(staff);requirePermission(staff,'inventory.read');
    const q=validate(c.partsFilters,raw);
    const {rows:[value]}=await this.db.pool.query(`WITH base AS MATERIALIZED (${projection}),scope AS (
      SELECT * FROM base WHERE ($1::uuid IS NULL OR "orderId"=$1) AND ($2::uuid IS NULL OR "workshopId"=$2)),filtered AS (
      SELECT * FROM scope WHERE ($3::text IS NULL OR strpos(lower(concat_ws(' ',title,sku,gtin,"orderReference",workshop)),lower($3))>0)
      AND (NOT $4 OR (NOT cancelled AND shortage>coalesce(available,0)))),
      records AS (SELECT * FROM filtered ORDER BY cancelled,"createdAt" DESC,id LIMIT $5 OFFSET $6)
      SELECT (SELECT count(*)::int FROM filtered) AS total,
        coalesce((SELECT jsonb_agg(to_jsonb(records) ORDER BY cancelled,"createdAt" DESC,id) FROM records),'[]') AS items,
        (SELECT jsonb_build_object('required',count(*) FILTER(WHERE NOT cancelled AND shortage>0),'held',coalesce(sum(held),0),
          'issued',coalesce(sum(issued),0),'consumed',coalesce(sum(consumed),0),
          'shortage',count(*) FILTER(WHERE NOT cancelled AND shortage>coalesce(available,0))) FROM scope) AS summary`,
    [q.orderId??null,q.workshopId??null,q.q??null,q.shortage==='yes',q.limit,q.offset]);
    return {...value,limit:q.limit,offset:q.offset,hasMore:q.offset+q.limit<value.total};
  }

  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    jobAccess(staff);requirePermission(staff,'inventory.read');
    const id=key(raw);
    const [{rows:[item]},{rows:reservations},{rows:issues},{rows:history},{rows:procurement}]=await Promise.all([
      this.db.pool.query(projection+' WHERE r.id=$1',[id]),
      this.db.pool.query(`SELECT s.id,s.quantity,l.name AS warehouse,s.movement_id AS "movementId",
        CASE WHEN s.status='held' AND s.expires_at<=clock_timestamp() THEN 'expired' ELSE s.status END AS status
        FROM stock_reservations s JOIN business_locations l ON l.id=s.location_id WHERE s.workshop_requirement_id=$1 ORDER BY s.created_at DESC,s.id`,[id]),
      this.db.pool.query(`SELECT i.id,i.quantity,l.name AS warehouse,i.movement_id AS "movementId",i.issued_at AS "issuedAt",
        coalesce((SELECT sum(d.quantity) FROM workshop_part_dispositions d WHERE d.issue_id=i.id),0)::int AS disposed
        FROM workshop_part_issues i JOIN stock_reservations s ON s.id=i.reservation_id JOIN business_locations l ON l.id=s.location_id
        WHERE i.requirement_id=$1 ORDER BY i.issued_at DESC,i.id`,[id]),
      this.db.pool.query(`SELECT d.id,d.kind,d.quantity,d.reference,d.created_at AS "createdAt",d.movement_id AS "movementId",a.display_name AS actor
        FROM workshop_part_dispositions d JOIN workshop_part_issues i ON i.id=d.issue_id JOIN staff_accounts a ON a.id=d.actor_id
        WHERE i.requirement_id=$1 ORDER BY d.created_at DESC,d.id`,[id]),
      this.db.pool.query(`SELECT r.id,r.quantity,r.reference,r.status,r.created_at AS "createdAt",s.name AS supplier
        FROM workshop_procurement_requests r LEFT JOIN suppliers s ON s.id=r.supplier_id
        WHERE r.requirement_id=$1 ORDER BY r.created_at DESC,r.id`,[id]),
    ]);
    if (!item) throw new NotFoundException();
    return {...item,reservations,issues,history,procurement};
  }

  @Post()
  create(@Req() {staff}:SessionRequest,@Body() input:unknown) {
    jobAccess(staff,true);
    const data=validate(c.requirement,input),id=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.parts.requirement',id,async db=>{
      if (data.orderId) {
        const job=await lockJob(db,data.orderId);
        if (job.location_id!==data.workshopId||!['open','in_progress'].includes(job.status)) throw new ConflictException('Open job at this workshop required');
      }
      await workshop(db,data.workshopId);
      if (data.variantId) {
        requirePermission(staff,'products.read');
        if (!(await db.query(`SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND NOT(v.is_demo OR p.is_demo)`,[data.variantId])).rowCount)
          throw new NotFoundException('Canonical operational SKU required');
      }
      await db.query(`INSERT INTO workshop_part_requirements(id,workshop_id,order_id,variant_id,title,quantity,note,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[id,data.workshopId,data.orderId,data.variantId,data.title,data.quantity,data.note,staff.id]);
      return {id,revision:1};
    });
  }

  @Post('warehouse')
  async warehouse(@Req() {staff}:SessionRequest,@Body() input:unknown) {
    jobAccess(staff,true);requirePermission(staff,'inventory.adjust');
    const data=validate(c.warehouseConfig,input);
    await requireWarehouse(this.db,staff,data.warehouseId);
    return commercialWrite(this.db,staff.id,'workshop.parts.warehouse',data.workshopId,async db=>{
      await workshop(db,data.workshopId);
      await db.query(`INSERT INTO workshop_consumption_warehouses(workshop_id,warehouse_id) VALUES($1,$2)
        ON CONFLICT(workshop_id) DO UPDATE SET warehouse_id=EXCLUDED.warehouse_id`,[data.workshopId,data.warehouseId]);
      return {id:data.workshopId,revision:1};
    });
  }

  @Post(':id/holds')
  reserve(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() input:unknown) {
    jobAccess(staff,true);requirePermission(staff,'inventory.adjust');
    const id=key(raw),data=validate(c.partHold,input);
    return commercialWrite(this.db,staff.id,'workshop.parts.reserve',id,async db=>{
      const row=await locked(db,id);
      const {rows:[existing]}=await db.query(`SELECT workshop_requirement_id,quantity,duration_minutes,reference,created_by FROM stock_reservations WHERE id=$1`,[data.reservationId]);
      if (existing) {
        if (existing.workshop_requirement_id===id&&existing.quantity===data.quantity&&existing.duration_minutes===data.duration&&
            existing.reference===data.reference&&existing.created_by===staff.id) return {id,revision:row.revision};
        throw new ConflictException('Reservation identifier already used');
      }
      if (!row.variant_id||!row.warehouse_id) throw new ConflictException('Choose a canonical SKU and set the consumption warehouse');
      await requireWarehouse(this.db,staff,row.warehouse_id);
      const physical=await lockStock(db,row.warehouse_id,row.variant_id);
      const {rows:[scope]}=await db.query(projection+' WHERE r.id=$1',[id]);
      if (data.quantity>scope.shortage||BigInt(physical)-await heldQuantity(db,row.warehouse_id,row.variant_id)<BigInt(data.quantity))
        throw new ConflictException('Insufficient available stock or requested quantity');
      await db.query(`INSERT INTO stock_reservations(id,location_id,variant_id,quantity,duration_minutes,
        reference,created_by,expires_at,workshop_order_id,workshop_requirement_id)
        VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp()+($5::integer*interval '1 minute'),$8,$9)`,
      [data.reservationId,row.warehouse_id,row.variant_id,data.quantity,data.duration,data.reference,staff.id,row.order_id,id]);
      await writeAudit(db,staff.id,'inventory.reservation.hold',data.reservationId);
      return touch(db,id);
    });
  }

  @Patch(':id/holds')
  settle(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() input:unknown) {
    jobAccess(staff,true);requirePermission(staff,'inventory.adjust');
    const id=key(raw),data=validate(c.partIssue,input);
    return commercialWrite(this.db,staff.id,'workshop.parts.'+data.action,id,async db=>{
      await locked(db,id);
      const {rows:[initial]}=await db.query('SELECT location_id,variant_id FROM stock_reservations WHERE id=$1 AND workshop_requirement_id=$2',[data.reservationId,id]);
      if (!initial) throw new NotFoundException();
      const location=initial.location_id,variant=initial.variant_id;
      await requireWarehouse(this.db,staff,location);
      const physical=await lockStock(db,location,variant);
      const {rows:[hold]}=await db.query(`SELECT *,expires_at<=clock_timestamp() AS expired FROM stock_reservations WHERE id=$1 FOR UPDATE`,[data.reservationId]);
      if (hold.status!=='held'||hold.expired) throw new ConflictException('Reservation is not active');
      const issuing=data.action==='issue';
      if (issuing&&physical<hold.quantity) throw new ConflictException('Insufficient physical stock');
      const movement=issuing?await appendStockMovement(db,{location,variant,delta:-hold.quantity,quantity:physical-hold.quantity,
        reason:'Eliberare piese atelier',actor:staff.id}):null;
      await db.query(`UPDATE stock_reservations SET status=$2,settled_by=$3,settled_at=clock_timestamp(),movement_id=$4 WHERE id=$1`,
      [data.reservationId,issuing?'consumed':'released',staff.id,movement]);
      if (movement) {
        await db.query(`INSERT INTO workshop_part_issues(id,requirement_id,reservation_id,quantity,movement_id,issued_by)
          VALUES($1,$2,$3,$4,$5,$6)`,[randomUUID(),id,data.reservationId,hold.quantity,movement,staff.id]);
        await writeAudit(db,staff.id,'inventory.adjust',movement);
      } else await writeAudit(db,staff.id,'inventory.reservation.release',data.reservationId);
      return touch(db,id);
    });
  }

  @Post(':id/issues/:issueId')
  disposition(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('issueId') rawIssue:unknown,@Body() input:unknown) {
    jobAccess(staff,true);requirePermission(staff,'inventory.adjust');
    const id=key(raw),issueId=key(rawIssue),data=validate(c.partUse,input);
    return commercialWrite(this.db,staff.id,'workshop.parts.'+data.kind,id,async db=>{
      const requirement=await locked(db,id,true);
      const {rows:[current]}=await db.query(`SELECT i.quantity,s.location_id,s.variant_id FROM workshop_part_issues i JOIN stock_reservations s
        ON s.id=i.reservation_id WHERE i.id=$1 AND i.requirement_id=$2 FOR UPDATE OF i`,[issueId,id]);
      if (!current) throw new NotFoundException();
      const {rows:[previous]}=await db.query('SELECT * FROM workshop_part_dispositions WHERE id=$1',[data.id]);
      if (previous) {
        if (previous.issue_id===issueId&&previous.kind===data.kind&&previous.quantity===data.quantity&&previous.reference===data.reference&&
          previous.actor_id===staff.id) return {id,revision:requirement.revision};
        throw new ConflictException('Disposition identifier reused');
      }
      await requireWarehouse(this.db,staff,current.location_id);
      const {rows:[sum]}=await db.query('SELECT coalesce(sum(quantity),0)::int AS used FROM workshop_part_dispositions WHERE issue_id=$1',[issueId]);
      if (sum.used+data.quantity>current.quantity) throw new ConflictException('Quantity already used, returned or rejected');
      let movement=null;
      if (data.kind==='returned') {
        const balance=await lockStock(db,current.location_id,current.variant_id);
        movement=await appendStockMovement(db,{location:current.location_id,variant:current.variant_id,delta:data.quantity,
          quantity:balance+data.quantity,reason:'Retur piese neutilizate',actor:staff.id});
        await writeAudit(db,staff.id,'inventory.adjust',movement);
      }
      await db.query(`INSERT INTO workshop_part_dispositions(id,issue_id,kind,quantity,reference,movement_id,actor_id)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[data.id,issueId,data.kind,data.quantity,data.reference,movement,staff.id]);
      return touch(db,id);
    });
  }

  @Post(':id/procurement')
  procure(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() input:unknown) {
    jobAccess(staff,true);
    const id=key(raw),data=validate(c.procurement,input);
    if (data.supplierId) requirePermission(staff,'suppliers.manage');
    return commercialWrite(this.db,staff.id,'workshop.parts.procurement',id,async db=>{
      await locked(db,id);
      const {rows:[scope]}=await db.query(projection+' WHERE r.id=$1',[id]);
      if (data.quantity>scope.shortage) throw new ConflictException('Procurement quantity exceeds unfulfilled requirement');
      await db.query(`INSERT INTO workshop_procurement_requests(id,requirement_id,supplier_id,quantity,reference,actor_id)
        VALUES($1,$2,$3,$4,$5,$6)`,[randomUUID(),id,data.supplierId,data.quantity,data.reference,staff.id]);
      return touch(db,id);
    });
  }
  @Patch(':id/procurement/:procurementId')
  closeProcurement(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('procurementId') rawProcurement:unknown,@Body() input:unknown) {
    jobAccess(staff,true);
    const id=key(raw),procurement=key(rawProcurement),data=validate(c.procurementClose,input);
    return commercialWrite(this.db,staff.id,'workshop.parts.procurement.'+data.status,id,async db=>{
      await locked(db,id,true);
      if (!(await db.query("UPDATE workshop_procurement_requests SET status=$3 WHERE id=$1 AND requirement_id=$2 AND status='requested'",
        [procurement,id,data.status])).rowCount) throw new ConflictException('Procurement request no longer open');
      return touch(db,id);
    });
  }
}
async function workshop(db:PoolClient,id:string) {
  if (!(await db.query(`SELECT 1 FROM business_locations WHERE id=$1 AND active AND NOT is_demo AND capabilities @> '["workshop"]'`,[id])).rowCount)
    throw new BadRequestException('Workshop is unavailable');
}
async function locked(db:PoolClient,id:string,afterClose=false) {
  const {rows:[lookup]}=await db.query('SELECT order_id FROM workshop_part_requirements WHERE id=$1',[id]);
  if (!lookup) throw new NotFoundException();
  if (lookup.order_id) {
    const order=await lockJob(db,lookup.order_id);
    if (!afterClose&&!['open','in_progress'].includes(order.status)) throw new ConflictException('Workshop order is closed');
  }
  const {rows:[requirement]}=await db.query(`SELECT r.*,x.warehouse_id FROM workshop_part_requirements r
    LEFT JOIN workshop_consumption_warehouses x ON x.workshop_id=r.workshop_id WHERE r.id=$1 FOR UPDATE OF r`,[id]);
  if (requirement.cancelled_at) throw new ConflictException('Requirement cancelled');
  return requirement;
}
async function touch(db:PoolClient,id:string) {
  const {rows:[row]}=await db.query('UPDATE workshop_part_requirements SET revision=revision+1 WHERE id=$1 RETURNING id,revision',[id]);
  return row;
}
