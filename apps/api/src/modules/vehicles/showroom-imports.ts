import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Post,Query,Req,UseGuards } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { writeAudit } from '../audit/audit';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import * as contract from './showroom-contract';
import { createDocument } from './showroom-documents';
import { createOem,validateOem } from './showroom-oem';

const kinds=z.enum(['oem','documents']);
type Kind=z.infer<typeof kinds>;
type Entry=z.infer<typeof contract.referenceImportRow>;
const columns={
  oem:['vehicle_variant_id','product_variant_id','title','oem_reference','evidence','source_type','verdict','conditions','evidence_document_id'],
  documents:['title','type','reference','url','visibility','provenance','target','target_id'],
};
function permission(staff:SessionRequest['staff'],kind:Kind) {
  requirePermission(staff,'vehicles.manage');
  if (kind==='oem') requirePermission(staff,'products.manage');
}
const projection=`id,source,created_at AS "recordedAt",applied_at AS "appliedAt",items,(result->>'applied')::int AS applied`;
@Controller('v1/staff/showroom-imports')
@UseGuards(SessionGuard)
export class ShowroomImportController {
  constructor(private readonly db:Database) {}
  @Get(':kind')
  async list(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Query() query:unknown) {
    const kind=validate(kinds,raw),f=validate(pageQuery,query);
    permission(staff,kind);
    const {rows}=await this.db.pool.query(`SELECT ${projection} FROM showroom_import_jobs WHERE kind=$1 AND created_by=$2
      ORDER BY created_at DESC,id LIMIT $3 OFFSET $4`,[kind,staff.id,f.limit+1,f.offset]);
    return page(rows,f);
  }
  @Post(':kind')
  build(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Body() body:unknown) {
    const kind=validate(kinds,raw),input=validate(contract.referenceImport,body),id=randomUUID();
    permission(staff,kind);
    let rows:string[][];
    try { rows=parse(input.csv,{bom:true,trim:true,skip_empty_lines:true,max_record_size:6000}); }
    catch { throw new BadRequestException('The CSV columns could not be read'); }
    const [header,...data]=rows,expected=columns[kind];
    if (!header||header.length!==expected.length||expected.some((value,index)=>value!==header[index])||!data.length||data.length>150)
      throw new BadRequestException('Use the specified headers and at most 150 data rows');
    return commercialWrite(this.db,staff.id,'showroom.'+kind+'.import.stage',id,async db=>{
      const items:Entry[]=[];
      for (const [index,record] of data.entries()) items.push(await review(db,kind,index,record,staff));
      await db.query('INSERT INTO showroom_import_jobs(id,kind,source,items,created_by) VALUES($1,$2,$3,$4,$5)',
        [id,kind,input.source,JSON.stringify(items),staff.id]);
      return {id,revision:1};
    });
  }
  @Post(':kind/:id/apply')
  apply(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') rawId:unknown,@Body() body:unknown) {
    const kind=validate(kinds,raw),id=validate(canonicalId,rawId);
    validate(contract.referenceImportApply,body);permission(staff,kind);
    return commercialWrite(this.db,staff.id,'showroom.'+kind+'.import.apply',id,async db=>{
      const {rows:[batch]}=await db.query('SELECT * FROM showroom_import_jobs WHERE id=$1 AND kind=$2 AND created_by=$3 FOR UPDATE',[id,kind,staff.id]);
      if (!batch) throw new NotFoundException();
      if (batch.applied_at) return {id,revision:1};
      if (batch.items.some((item:Entry)=>!item.valid)) throw new ConflictException('The staged batch contains errors');
      for (const item of batch.items as Entry[]) {
        const resource=randomUUID();
        if (kind==='oem') await createOem(db,resource,staff.id,validate(contract.oemCreate,item.data),true);
        else await createDocument(db,resource,staff.id,validate(contract.documentCreate,item.data));
        await writeAudit(db,staff.id,'showroom.'+kind+'.import.record',resource,'staff',{batch:id,line:item.line});
      }
      await db.query('UPDATE showroom_import_jobs SET applied_at=clock_timestamp(),result=$2 WHERE id=$1',[id,{applied:batch.items.length}]);
      return {id,revision:1};
    });
  }
}

async function review(db:PoolClient,kind:Kind,index:number,row:string[],staff:SessionRequest['staff']):Promise<Entry> {
  let data:Entry['data']={};
  try {
    if (kind==='oem') {
      const [variantId,productVariantId,title,reference,evidence,sourceType,verdict,conditions,document]=row;
      const resolvedVehicle=canonicalId.safeParse(variantId);
      const resolvedProduct=canonicalId.safeParse(productVariantId);
      const product=resolvedProduct.success?resolvedProduct.data:await findSku(db,productVariantId);
      if (!resolvedVehicle.success||!product) throw new BadRequestException('Unresolved canonical identifier');
      const record=validate(contract.oemCreate,{variantId:resolvedVehicle.data,productVariantId:product,title,reference,evidence,sourceType,
        verdict,conditions,locator:'',documentId:document||null,supersedesId:null});
      data=record;
      await validateOem(db,record,true);
      if ((await db.query(`SELECT 1 FROM showroom_references WHERE kind='oem' AND vehicle_variant_id=$1 AND product_variant_id=$2
        AND lower(oem_reference)=lower($3) AND oem_status IN ('draft','review','verified','conflict')`,
      [record.variantId,record.productVariantId,record.reference])).rowCount) throw new ConflictException('Existing OEM association');
    } else {
      const [title,type,reference,url,visibility,provenance,target,targetId]=row;
      if (target==='accessory') requirePermission(staff,'products.read');
      const record=validate(contract.documentCreate,{title,type,reference:reference||null,externalUrl:url,visibility,provenance,
        description:'',language:'',originalDate:null,versionLabel:'',rightsReference:'',
        association:target&&targetId?{target,targetId,note:'',year:null,generationId:null}:undefined});
      data=record;
      if ((await db.query(`SELECT 1 FROM showroom_assets WHERE external_url=$1 AND document_type=$2 AND archived_at IS NULL LIMIT 1`,
        [url,type])).rowCount) throw new ConflictException('Existing source');
      if (record.association) {
        const table={manufacturer:'manufacturers',model:'vehicles',configuration:'vehicle_variants',accessory:'product_variants'}[record.association.target];
        if (!(await db.query(`SELECT 1 FROM ${table} WHERE id=$1 AND NOT is_demo`,[record.association.targetId])).rowCount)
          throw new BadRequestException('Unresolved applicability');
      }
    }
    return {line:index+2,valid:true,message:null,data};
  } catch(error) {
    return {line:index+2,valid:false,message:error instanceof ConflictException?
      'Există deja o asociere sau o sursă pentru această înregistrare.':'Verifică formatul, identificatorii canonici, accesul și dovada.',data};
  }
}
async function findSku(db:PoolClient,identifier:string) {
  const {rows}=await db.query(`SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
    WHERE NOT(v.is_demo OR p.is_demo) AND (v.sku=$1 OR (v.gtin IS NOT NULL AND $1 ~ '^[0-9]{8,14}$' AND lpad(v.gtin,14,'0')=lpad($1,14,'0')))
    LIMIT 2`,[identifier]);
  return rows.length===1?rows[0].id:undefined;
}
