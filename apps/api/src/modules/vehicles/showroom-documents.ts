import { randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { GetObjectCommand,PutObjectCommand } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { storage } from '../catalogue/product-storage';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import * as contract from './showroom-contract';
import { checkFile } from './showroom-file-validation';

const read='vehicles.read',write='vehicles.manage';
type Staff=SessionRequest['staff'];
type DocInput=z.infer<typeof contract.documentCreate>|z.infer<typeof contract.documentUpdate>;
const classification=`CASE WHEN a.archived_at IS NOT NULL THEN 'archived' ELSE coalesce(a.publication_state,'draft') END`;
const projection=`a.id,a.title,a.document_type AS type,a.reference,coalesce(a.description,'') AS description,
  coalesce(a.language,'') AS language,to_char(a.original_date,'YYYY-MM-DD') AS "originalDate",coalesce(a.version_label,'') AS "versionLabel",
  coalesce(a.provenance,'') AS provenance,coalesce(a.rights_reference,'') AS "rightsReference",a.visibility,a.external_url AS "externalUrl",
  a.revision,${classification} AS status,a.updated_at AS "updatedAt",a.created_at AS "createdAt",a.filename,a.publication_sealed AS sealed,
  (a.object_key IS NOT NULL) AS "hasStoredFile",
  (a.object_key IS NOT NULL OR a.external_url IS NOT NULL) AS "sourceAvailable",a.supersedes_id AS "supersedesId",a.superseded_at AS "supersededAt",
  ((SELECT count(*)::int FROM showroom_document_applicability d WHERE d.document_id=a.id)
    + CASE WHEN num_nonnulls(a.manufacturer_id,a.vehicle_id,a.variant_id)>0 THEN 1 ELSE 0 END) AS "associationCount",
  (SELECT count(*)::int FROM showroom_references r WHERE r.evidence_document_id=a.id) AS "evidenceCount",
  (WITH RECURSIVE history AS (SELECT a.id,a.supersedes_id UNION ALL
    SELECT x.id,x.supersedes_id FROM showroom_assets x JOIN history h ON x.id=h.supersedes_id)
    SELECT count(*)::int FROM history) AS "versionCount",
  coalesce(nullif(concat_ws(' · ',m.name,v.model,w.label),''), (SELECT string_agg(labels.label,'; ' ORDER BY labels.label)
    FROM (SELECT DISTINCT concat_ws(' · ',am.name,av.model,aw.label) AS label
      FROM showroom_document_applicability d LEFT JOIN vehicle_variants aw ON aw.id=d.variant_id
      LEFT JOIN vehicles av ON av.id=coalesce(d.vehicle_id,aw.vehicle_id)
      LEFT JOIN manufacturers am ON am.id=coalesce(d.manufacturer_id,av.manufacturer_id)
      WHERE d.document_id=a.id AND d.product_variant_id IS NULL) labels),'') AS "applicabilityLabel"`;
const joins=`FROM showroom_assets a LEFT JOIN vehicle_variants w ON w.id=a.variant_id
  LEFT JOIN vehicles v ON v.id=coalesce(a.vehicle_id,w.vehicle_id)
  LEFT JOIN manufacturers m ON m.id=coalesce(a.manufacturer_id,v.manufacturer_id)`;
const scopeSql=`m.id AS "manufacturerId",v.id AS "modelId",w.id AS "variantId",v.universe AS universe`;
const readable = (staff:Staff)=>staff.permissions.includes(write);
const parse = (raw:unknown)=>validate(canonicalId,raw);

@Controller('v1/staff/showroom-documents')
@UseGuards(SessionGuard)
export class ShowroomDocumentsController {
  constructor(private readonly db:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    requirePermission(staff,read);
    const f=validate(contract.documentFilters,query);
    const order=f.sort==='type'?'type,title':f.sort==='updated'?'"updatedAt" DESC NULLS LAST,title':'title';
    const filter=`WHERE ($2::text IS NULL OR strpos(lower(concat_ws(' ',title,reference,provenance,"applicabilityLabel")),lower($2))>0)
      AND ($3::text IS NULL OR type=$3) AND ($4::text IS NULL OR status=$4) AND ($5::text IS NULL OR visibility=$5)
      AND ($6::uuid IS NULL OR "manufacturerId"=$6 OR EXISTS(SELECT 1 FROM showroom_document_applicability d LEFT JOIN vehicle_variants w
        ON w.id=d.variant_id LEFT JOIN vehicles v ON v.id=coalesce(d.vehicle_id,w.vehicle_id)
        WHERE d.document_id=register.id AND coalesce(d.manufacturer_id,v.manufacturer_id)=$6))
      AND ($7::uuid IS NULL OR "modelId"=$7 OR EXISTS(SELECT 1 FROM showroom_document_applicability d LEFT JOIN vehicle_variants w
        ON w.id=d.variant_id WHERE d.document_id=register.id AND coalesce(d.vehicle_id,w.vehicle_id)=$7))
      AND ($8::uuid IS NULL OR "variantId"=$8 OR EXISTS(SELECT 1 FROM showroom_document_applicability d
        WHERE d.document_id=register.id AND d.variant_id=$8))
      AND ($9::text IS NULL OR universe=$9 OR EXISTS(SELECT 1 FROM showroom_document_applicability d
        LEFT JOIN vehicle_variants w ON w.id=d.variant_id LEFT JOIN vehicles v ON v.id=coalesce(d.vehicle_id,w.vehicle_id)
        WHERE d.document_id=register.id AND v.universe=$9))
      AND CASE $12::text
        WHEN 'associations' THEN "associationCount">0 WHEN 'evidence' THEN "evidenceCount">0
        WHEN 'versions' THEN "versionCount">1 OR EXISTS(SELECT 1 FROM showroom_assets v WHERE v.supersedes_id=register.id AND ($1 OR v.visibility='public'))
        ELSE true END`;
    const {rows:[result]}=await this.db.pool.query(`WITH register AS MATERIALIZED (SELECT ${projection},${scopeSql}
      ${joins} WHERE a.kind='document' AND (a.superseded_at IS NULL OR $12='versions') AND ($1 OR a.visibility='public')),
      filtered AS (SELECT * FROM register ${filter}),
      records AS (SELECT * FROM filtered ORDER BY ${order},id LIMIT $10 OFFSET $11)
      SELECT coalesce((SELECT jsonb_agg(to_jsonb(records) ORDER BY ${order},id) FROM records),'[]') AS items,
      (SELECT count(*)::int FROM filtered) AS total,
      (SELECT jsonb_build_object('total',count(*),'published',count(*) FILTER(WHERE status='published'),
        'draft',count(*) FILTER(WHERE status IN ('draft','review')),'evidence',count(*) FILTER(WHERE "evidenceCount">0),
        'manuals',count(*) FILTER(WHERE type IN ('manual','installation'))) FROM filtered) AS summary`,
    [readable(staff),f.q??null,f.type??null,f.status??null,f.visibility??null,f.manufacturerId??null,f.modelId??null,
      f.variantId??null,f.universe??null,f.limit,f.offset,f.view??'library']);
    return {...result,limit:f.limit,offset:f.offset,hasMore:f.offset+f.limit<result.total};
  }

  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    return this.document(staff,parse(raw));
  }
  async document(staff:Staff,id:string) {
    requirePermission(staff,read);
    const {rows:[record]}=await this.db.pool.query(`SELECT ${projection} ${joins} WHERE a.id=$1 AND a.kind='document' AND ($2 OR a.visibility='public')`,
    [id,readable(staff)]);
    if (!record) throw new NotFoundException('Document not found');
    return record;
  }

  @Post()
  create(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    const input=validate(contract.documentCreate,raw),id=randomUUID();
    requirePermission(staff,write);
    if (input.association?.target==='accessory') requirePermission(staff,'products.read');
    return commercialWrite(this.db,staff.id,'showroom.document.create',id,db=>createDocument(db,id,staff.id,input));
  }
  @Patch(':id')
  update(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    const input=validate(contract.documentUpdate,raw),id=parse(rawId);
    requirePermission(staff,write);
    return commercialWrite(this.db,staff.id,'showroom.document.metadata',id,async db=>{
      const record=await lockDocument(db,id,input.expectedRevision);
      if (record.publication_sealed||record.superseded_at) throw new ConflictException('Create a new version to edit a sealed document');
      requireDocInput(input);
      if (record.external_url!==input.externalUrl && record.object_key) throw new ConflictException('Create a new version to replace the source');
      if (await isEvidence(db,id) && (record.external_url!==input.externalUrl||record.visibility!==input.visibility))
        throw new ConflictException('A document used as evidence requires a new version before changing its source or access');
      await db.query(`UPDATE showroom_assets SET title=$2,document_type=$3,reference=$4,description=$5,language=$6,original_date=$7,
        version_label=$8,provenance=$9,rights_reference=$10,visibility=$11,external_url=$12,
        completed_at=CASE WHEN $12::text IS NOT NULL THEN coalesce(completed_at,clock_timestamp())
          WHEN object_key IS NOT NULL THEN completed_at END WHERE id=$1`,[id,...metadata(input)]);
      return documentTouch(db,id);
    });
  }
  @Patch(':id/lifecycle')
  lifecycle(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    const input=validate(contract.documentLifecycle,raw),id=parse(rawId);
    requirePermission(staff,write);
    if (input.status==='published') requirePermission(staff,'vehicles.publish');
    return commercialWrite(this.db,staff.id,'showroom.document.'+input.status,id,async db=>{
      const record=await lockDocument(db,id,input.expectedRevision,true);
      if (input.status==='published'&&(record.visibility!=='public'||!record.rights_reference||(!record.object_key&&!record.external_url)||
          record.superseded_at||record.archived_at))
        throw new ConflictException('Publication requires a source, public classification and distribution rights');
      if (input.status==='archived'&&await isEvidence(db,id)) throw new ConflictException('Document supports a verified OEM association');
      if (input.status==='published'&&record.supersedes_id&&record.publication_state!=='published')
        await db.query(`UPDATE showroom_assets SET superseded_at=coalesce(superseded_at,clock_timestamp())
          WHERE id=$1`,[record.supersedes_id]);
      await db.query(`UPDATE showroom_assets SET publication_state=$2,publication_sealed=publication_sealed OR $2='published',
        archived_at=CASE WHEN $2='archived' THEN clock_timestamp() END WHERE id=$1`,
      [id,input.status]);
      return documentTouch(db,id);
    });
  }

  @Get(':id/associations')
  async associations(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() raw:unknown) {
    const id=parse(rawId),f=validate(pageQuery,raw);
    await this.document(staff,id);
    const {rows}=await this.db.pool.query(`SELECT d.id,CASE WHEN d.manufacturer_id IS NOT NULL THEN 'manufacturer'
        WHEN d.vehicle_id IS NOT NULL THEN 'model' WHEN d.variant_id IS NOT NULL THEN 'configuration' ELSE 'accessory' END AS target,
      coalesce(d.manufacturer_id,d.vehicle_id,d.variant_id,d.product_variant_id) AS "targetId",d.generation_id AS "generationId",
      d.model_year AS year,d.note,coalesce(m.name,v.model,w.label,p.sku) AS label FROM showroom_document_applicability d
      LEFT JOIN manufacturers m ON m.id=d.manufacturer_id LEFT JOIN vehicles v ON v.id=d.vehicle_id
      LEFT JOIN vehicle_variants w ON w.id=d.variant_id LEFT JOIN product_variants p ON p.id=d.product_variant_id
      WHERE d.document_id=$1 ORDER BY label,d.id LIMIT $2 OFFSET $3`,[id,f.limit+1,f.offset]);
    return page(rows,f);
  }

  @Patch(':id/associations')
  associate(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    const input=validate(contract.documentAssociation,raw),id=parse(rawId);
    requirePermission(staff,write);
    if (input.target==='accessory') requirePermission(staff,'products.read');
    return commercialWrite(this.db,staff.id,'showroom.document.applicability',id,async db=>{
      const record=await lockDocument(db,id,input.expectedRevision);
      if(record.publication_sealed||record.superseded_at)throw new ConflictException('Create a new version to change applicability');
      if (input.removeId) {
        if (await isEvidence(db,id)) throw new ConflictException('Document supports a verified OEM association');
        if (!(await db.query('DELETE FROM showroom_document_applicability WHERE id=$1 AND document_id=$2',[input.removeId,id])).rowCount)
          throw new NotFoundException();
      } else await putAssociation(db,id,input);
      return documentTouch(db,id);
    });
  }

  @Get(':id/versions')
  async versions(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() raw:unknown) {
    const id=parse(rawId),f=validate(pageQuery,raw);
    await this.document(staff,id);
    const {rows}=await this.db.pool.query(`WITH RECURSIVE ancestors AS (
      SELECT id,supersedes_id FROM showroom_assets WHERE id=$1
      UNION ALL SELECT a.id,a.supersedes_id FROM showroom_assets a JOIN ancestors p ON a.id=p.supersedes_id),
      versions AS (SELECT id FROM ancestors WHERE supersedes_id IS NULL UNION ALL
        SELECT a.id FROM showroom_assets a JOIN versions p ON a.supersedes_id=p.id)
      SELECT ${projection} ${joins} JOIN versions ver ON ver.id=a.id AND a.kind='document'
      WHERE ($2 OR a.visibility='public') ORDER BY a.created_at DESC,a.id LIMIT $3 OFFSET $4`,[id,readable(staff),f.limit+1,f.offset]);
    return page(rows,f);
  }

  @Get(':id/audit')
  async audit(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() raw:unknown) {
    requirePermission(staff,'staff.audit.read');
    const id=parse(rawId),f=validate(pageQuery,raw);
    await this.document(staff,id);
    const {rows}=await this.db.pool.query(`SELECT e.id,e.action,s.display_name AS actor,e.recorded_at AS "recordedAt",e.change_summary AS changes
      FROM audit_events e LEFT JOIN staff_accounts s ON s.id=e.actor_id WHERE e.resource_id=$1
      ORDER BY e.recorded_at DESC,e.id LIMIT $2 OFFSET $3`,[id,f.limit+1,f.offset]);
    return page(rows,f);
  }

  @Post(':id/upload')
  async start(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    const input=validate(contract.documentUpload,raw),id=parse(rawId),uploadId=randomUUID();
    requirePermission(staff,write);
    const client=storage(),bucket=process.env.AWS_S3_BUCKET!;
    try {
      return await this.db.transaction(async db=>{
        const record=await lockDocument(db,id,input.expectedRevision);
        if (record.object_key||record.external_url||record.publication_sealed||record.superseded_at)
          throw new ConflictException('Create a new document version before replacing the source');
        const post=await createPresignedPost(client,{Bucket:bucket,Key:'pending/'+uploadId,Expires:300,Fields:{'Content-Type':input.mime},
          Conditions:[['content-length-range',input.bytes,input.bytes],['eq','$Content-Type',input.mime]]});
        await db.query(`UPDATE showroom_assets SET filename=$2,mime=$3,bytes=$4,bucket=$5,pending_upload_id=$6,pending_upload_at=clock_timestamp()
          WHERE id=$1`,[id,input.filename,input.mime,input.bytes,bucket,uploadId]);
        return {uploadId,...post};
      });
    } finally {client.destroy();}
  }

  @Post(':id/upload/complete')
  finish(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    const input=validate(contract.mediaComplete,raw),id=parse(rawId);
    requirePermission(staff,write);
    return commercialWrite(this.db,staff.id,'showroom.document.upload',id,async db=>{
      const record=await lockDocument(db,id,input.expectedRevision);
      if (record.object_key||record.external_url||record.publication_sealed||record.superseded_at||record.pending_upload_id!==input.uploadId||
          !record.pending_upload_at||Date.now()-record.pending_upload_at.getTime()>600000) throw new ConflictException('Upload not available');
      const client=storage();
      try {
        const file=await client.send(new GetObjectCommand({Bucket:record.bucket,Key:'pending/'+input.uploadId}));
        if (!file.Body||file.ContentLength!==record.bytes||file.ContentType!==record.mime) throw new BadRequestException('Invalid file');
        const bytes=Buffer.from(await file.Body.transformToByteArray());
        await checkFile(bytes,record.mime);
        const key='showroom/documents/'+id+'/'+input.uploadId;
        await client.send(new PutObjectCommand({Bucket:record.bucket,Key:key,Body:bytes,ContentType:record.mime}));
        await db.query(`UPDATE showroom_assets SET object_key=$2,completed_at=clock_timestamp(),pending_upload_id=NULL,pending_upload_at=NULL WHERE id=$1`,[id,key]);
        return documentTouch(db,id);
      } finally {client.destroy();}
    });
  }
}
function requireDocInput(input:DocInput) {
  if ((input.type==='agreement'||input.type==='price_list')&&input.visibility!=='internal')
    throw new BadRequestException('This document type must be classified internal');
}
function metadata(input:DocInput) {
  return [input.title,input.type,input.reference,input.description,input.language,input.originalDate,input.versionLabel,
    input.provenance,input.rightsReference,input.visibility,input.externalUrl];
}
export async function createDocument(db:PoolClient,id:string,actor:string,input:z.infer<typeof contract.documentCreate>) {
  requireDocInput(input);
  let previous:Awaited<ReturnType<typeof lockDocument>>|undefined;
  if (input.supersedesId) {
    previous=await lockDocument(db,input.supersedesId,undefined,true);
    if ((await db.query('SELECT 1 FROM showroom_assets WHERE supersedes_id=$1 AND archived_at IS NULL LIMIT 1',[input.supersedesId])).rowCount)
      throw new ConflictException('A newer document version already exists');
  }
  if (!input.supersedesId&&input.externalUrl&&(await db.query(`SELECT 1 FROM showroom_assets WHERE kind='document'
    AND external_url=$1 AND document_type=$2 AND archived_at IS NULL LIMIT 1`,[input.externalUrl,input.type])).rowCount)
    throw new ConflictException('Associate the existing document instead');
  await db.query(`INSERT INTO showroom_assets(id,kind,filename,mime,title,document_type,reference,description,language,
    original_date,version_label,provenance,rights_reference,visibility,external_url,created_by,publication_state,supersedes_id,completed_at)
    VALUES($1,'document',$2,CASE WHEN $12::text IS NOT NULL THEN 'text/uri-list' ELSE 'application/pdf' END,
    $2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft',$14,CASE WHEN $12::text IS NOT NULL THEN clock_timestamp() END)`,
  [id,...metadata(input),actor,input.supersedesId??null]);
  if (input.association) await putAssociation(db,id,input.association);
  if (previous) {
    const {rows}=await db.query('SELECT * FROM showroom_document_applicability WHERE document_id=$1',[input.supersedesId]);
    if (previous.manufacturer_id||previous.vehicle_id||previous.variant_id)
      rows.push({manufacturer_id:previous.manufacturer_id,vehicle_id:previous.vehicle_id,variant_id:previous.variant_id,
        product_variant_id:null,generation_id:null,model_year:null,note:''});
    for (const row of rows) await db.query(`INSERT INTO showroom_document_applicability(id,document_id,manufacturer_id,vehicle_id,variant_id,
      product_variant_id,generation_id,model_year,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
      [randomUUID(),id,row.manufacturer_id,row.vehicle_id,row.variant_id,row.product_variant_id,row.generation_id,row.model_year,row.note]);
  }
  return {id,revision:1};
}
const associations={manufacturer:['manufacturers','manufacturer_id'],model:['vehicles','vehicle_id'],
  configuration:['vehicle_variants','variant_id'],accessory:['product_variants','product_variant_id']} as const;
const operationalTarget={
  manufacturer:"SELECT 1 FROM manufacturers m WHERE m.id=$1 AND NOT m.is_demo AND m.archived_at IS NULL",
  model:`SELECT 1 FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id WHERE v.id=$1
    AND NOT(v.is_demo OR m.is_demo) AND v.archived_at IS NULL AND m.archived_at IS NULL`,
  configuration:`SELECT 1 FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
    WHERE w.id=$1 AND NOT(w.is_demo OR v.is_demo OR m.is_demo) AND w.publication_state IS DISTINCT FROM 'archived'
    AND v.archived_at IS NULL AND m.archived_at IS NULL`,
  accessory:`SELECT 1 FROM product_variants s JOIN products p ON p.id=s.product_id WHERE s.id=$1 AND NOT(s.is_demo OR p.is_demo)`,
};
export async function validateDocumentAssociation(db:PoolClient,input:NonNullable<z.infer<typeof contract.documentCreate>['association']>) {
  if ((input.generationId||input.year)&&input.target!=='model') throw new BadRequestException('Generation and year require a model');
  if (!(await db.query(operationalTarget[input.target],[input.targetId])).rowCount) throw new BadRequestException('Operational target required');
  if (input.generationId&&!(await db.query(`SELECT 1 FROM vehicle_generations WHERE vehicle_id=$1 AND id=$2`,
    [input.targetId,input.generationId])).rowCount) throw new BadRequestException('Generation does not belong to the model');
  if (input.year&&!(await db.query(`SELECT 1 FROM vehicle_model_years WHERE vehicle_id=$1 AND model_year=$2
    AND ($3::uuid IS NULL OR generation_id=$3)`,[input.targetId,input.year,input.generationId])).rowCount)
    throw new BadRequestException('Year is outside the selected model or generation');
}
async function putAssociation(db:PoolClient,id:string,input:z.infer<typeof contract.documentCreate>['association']&object) {
  const [,column]=associations[input.target];
  await validateDocumentAssociation(db,input);
  await db.query(`INSERT INTO showroom_document_applicability(id,document_id,${column},generation_id,model_year,note)
    VALUES($1,$2,$3,$4,$5,$6)`,[randomUUID(),id,input.targetId,input.generationId,input.year,input.note]);
}
async function lockDocument(db:PoolClient,id:string,revision?:number,includeArchived=false) {
  const {rows:[record]}=await db.query("SELECT * FROM showroom_assets WHERE id=$1 AND kind='document' FOR UPDATE",[id]);
  if (!record) throw new NotFoundException('Document not found');
  if ((revision!==undefined&&record.revision!==revision)||(!includeArchived&&record.archived_at))
    throw new ConflictException('Document revision or state changed');
  return record;
}
function isEvidence(db:PoolClient,id:string) {
  return db.query("SELECT 1 FROM showroom_references WHERE evidence_document_id=$1 AND oem_status='verified' LIMIT 1",[id])
    .then(result=>Boolean(result.rowCount));
}
async function documentTouch(db:PoolClient,id:string) {
  const {rows:[result]}=await db.query('UPDATE showroom_assets SET revision=revision+1,updated_at=clock_timestamp() WHERE id=$1 RETURNING id,revision',[id]);
  return result as {id:string;revision:number};
}
