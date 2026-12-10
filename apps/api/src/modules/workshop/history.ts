import {randomUUID} from 'node:crypto';
import {BadRequestException,Body,Controller,Get,NotFoundException,Param,Post,Query,Req,UseGuards} from '@nestjs/common';
import {canonicalId,page,pageQuery} from '../../core/commercial';
import {Database} from '../../core/database';
import {validate} from '../../core/validation';
import {commercialWrite} from '../audit/commercial-write';
import {requirePermission,SessionGuard,type SessionRequest} from '../identity/session.guard';
import {jobAccess,jobReference} from './jobs';
import * as c from './history-contract';

const key=(id:unknown)=>validate(canonicalId,id);
const summaryProjection=`h.id,h.order_id AS "orderId",CASE WHEN o.id IS NOT NULL THEN ${jobReference} END AS reference,
  h.workshop_id AS "workshopId",l.name AS location,h.record_type AS "recordType",h.happened_at AS "happenedAt",h.category,
  h.customer_label AS customer,h.vehicle_label AS vehicle,h.summary,h.source_reference AS "sourceReference",
  (h.snapshot->>'used')::int AS used,h.snapshot->'reception'->>'mileage' AS "lastReading",
  h.snapshot->'reception'->>'readingUnit' AS "readingUnit",h.subject_key IS NOT NULL AS identified`;
const joins=`FROM workshop_service_history h JOIN business_locations l ON l.id=h.workshop_id LEFT JOIN workshop_orders o ON o.id=h.order_id`;
@Controller('v1/staff/workshop/service-history')
@UseGuards(SessionGuard)
export class WorkshopHistoryController {
  constructor(private readonly db:Database) {}
  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    jobAccess(staff);
    const q=validate(c.historyFilters,query),order=q.sort==='oldest'?'ASC':'DESC';
    const {rows:[result]}=await this.db.pool.query(`WITH base AS MATERIALIZED(SELECT ${summaryProjection},h.subject_key,h.snapshot->'reception'->>'serial' AS serial,
        h.snapshot->'reception'->>'registration' AS registration ${joins} WHERE ($1::uuid IS NULL OR h.workshop_id=$1)
        AND ($2::date IS NULL OR (h.happened_at AT TIME ZONE 'Europe/Bucharest')::date >=$2)
        AND ($3::date IS NULL OR (h.happened_at AT TIME ZONE 'Europe/Bucharest')::date <=$3)),
      filtered AS (SELECT * FROM base WHERE ($4::text IS NULL OR category=$4)
        AND ($5::text IS NULL OR strpos(lower(concat_ws(' ',reference,customer,vehicle,summary,serial,registration,"sourceReference")),lower($5))>0)
        AND ($6::uuid IS NULL OR subject_key=(SELECT subject_key FROM workshop_service_history WHERE id=$6))),
      records AS (SELECT * FROM filtered ORDER BY "happenedAt" ${order},id LIMIT $7 OFFSET $8)
      SELECT (SELECT count(*)::int FROM filtered) AS total,
        coalesce((SELECT jsonb_agg(to_jsonb(records)-'subject_key'-'serial'-'registration' ORDER BY "happenedAt" ${order},id) FROM records),'[]') AS items,
        (SELECT jsonb_build_object('total',count(*),'lastYear',count(*) FILTER(WHERE "happenedAt">=clock_timestamp()-interval '12 months'),
          'vehicles',count(DISTINCT subject_key),'parts',coalesce(sum(used),0)) FROM base) AS summary`,
    [q.locationId??null,q.from??null,q.to??null,q.category??null,q.q??null,q.subjectId??null,q.limit,q.offset]);
    return {...result,limit:q.limit,offset:q.offset,hasMore:q.offset+q.limit<result.total};
  }
  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    jobAccess(staff);
    const id=key(raw);
    const {rows:[item]}=await this.db.pool.query(`SELECT ${summaryProjection},h.snapshot,h.subject_key ${joins} WHERE h.id=$1`,[id]);
    if (!item) throw new NotFoundException();
    const {subject_key,...record}=item;
    const related=subject_key?(await this.db.pool.query(`SELECT ${summaryProjection} ${joins} WHERE h.subject_key=$1 AND h.id<>$2
      ORDER BY h.happened_at DESC,h.id LIMIT 25`,[subject_key,id])).rows:[];
    return {...record,related};
  }
  @Post()
  manual(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    jobAccess(staff,true);requirePermission(staff,'staff.audit.read');requirePermission(staff,'customers.read');
    const input=validate(c.historyManual,raw),id=randomUUID();
    return commercialWrite(this.db,staff.id,'workshop.history.external',id,async db=>{
      const [{rows:[customer]},{rows:[location]}]=await Promise.all([
        db.query('SELECT name FROM customers WHERE id=$1',[input.customerId]),
        db.query(`SELECT id FROM business_locations WHERE id=$1 AND NOT is_demo AND capabilities @> '["workshop"]'`,[input.locationId]),
      ]);
      if (!customer||!location) throw new NotFoundException();
      if (Date.parse(input.day)>Date.now()) throw new BadRequestException('Historical intervention date cannot be in the future');
      await db.query(`INSERT INTO workshop_service_history(id,workshop_id,record_type,happened_at,category,customer_label,vehicle_label,
        summary,source_reference,snapshot,recorded_by) VALUES($1,$2,'external_record',$3::date AT TIME ZONE 'Europe/Bucharest',$4,$5,$6,$7,$8,
        jsonb_build_object('source','external_record'),$9)`,
      [id,input.locationId,input.day,input.category,customer.name,input.vehicle,input.summary,input.sourceReference,staff.id]);
      return {id,revision:1};
    });
  }
  @Get(':id/addenda')
  async addenda(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    jobAccess(staff);
    const id=key(raw),f=validate(pageQuery,query);
    const {rows}=await this.db.pool.query(`SELECT n.id,n.kind,n.note,n.reference,to_char(n.due_on,'YYYY-MM-DD') AS "dueOn",
      s.display_name AS actor,n.created_at AS "recordedAt" FROM workshop_service_history_addenda n JOIN staff_accounts s ON s.id=n.actor_id
      WHERE n.history_id=$1 ORDER BY n.created_at DESC,n.id LIMIT $2 OFFSET $3`,[id,f.limit+1,f.offset]);
    return page(rows,f);
  }
  @Post(':id/addenda')
  addendum(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    jobAccess(staff,true);
    const id=key(raw),input=validate(c.historyAddendum,body),noteId=randomUUID();
    if (input.kind==='correction') requirePermission(staff,'staff.audit.read');
    return commercialWrite(this.db,staff.id,'workshop.history.'+input.kind,id,async db=>{
      if (!(await db.query('SELECT 1 FROM workshop_service_history WHERE id=$1 FOR SHARE',[id])).rowCount) throw new NotFoundException();
      await db.query(`INSERT INTO workshop_service_history_addenda(id,history_id,kind,note,reference,due_on,actor_id)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[noteId,id,input.kind,input.note,input.reference,input.dueOn,staff.id]);
      return {id,revision:1};
    });
  }
}
