import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { z } from 'zod';
import { demoContentEnabled, developmentDemoContentEnabled, localDemoDatabaseEnabled, publishedEditorialDemoEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { writeAudit } from '../audit/audit';
import { commercialWrite } from '../audit/commercial-write';
import { checkRevision, paged } from './content.repository';
import * as contract from './editorial.contract';
import { publicDailyTipVisibility } from './daily-tips.repository';
import { collectionAccess, publicArticleHero, referenceSearch, resolveMedia, resolveReferences } from './editorial.references';

type Draft = z.infer<typeof contract.draft>;
type Doc = Draft['document'];
type Ref = z.infer<typeof contract.target>;
type Query = z.infer<typeof contract.query>;
type Card = z.infer<typeof contract.card>;
type Connection = Pool | PoolClient;
type Working = {
  id:string; slug:string; proposed_slug:string|null; version:number; is_demo:boolean; archived_at:Date|null; working_revision:number|null; published_revision:number|null;
  state:'draft'|'review'|'published'|'archived'; content:Doc; notes:string|null; change_summary:string|null;
};
const refKey = (ref:Ref) => ref.kind+':'+ref.id;
const isObject = (value:unknown): value is Record<string,unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const mediaRef = (value:Record<string,unknown>): Ref | undefined =>
  typeof value.mediaRef === 'string' ? {kind:'media',id:value.mediaRef} : undefined;
const typedRef = (value:Record<string,unknown>): Ref | undefined =>
  typeof value.id === 'string' && contract.entity.safeParse(value.kind).success ? value as Ref : undefined;

function references(value:unknown) {
  const found = new Map<string,Ref>();
  function visit(node:unknown) {
    if (Array.isArray(node)) node.forEach(visit);
    if (!isObject(node)) return;
    const ref = mediaRef(node) ?? typedRef(node);
    if (ref) found.set(refKey(ref),ref);
    else Object.values(node).forEach(visit);
  }
  visit(value);
  return [...found.values()];
}

function project(value:unknown, allowed:Set<string>):unknown {
  if (Array.isArray(value)) return value.map(item=>project(item,allowed)).filter(item=>item !== undefined);
  if (!isObject(value)) return value;
  const ref = mediaRef(value) ?? typedRef(value);
  if (ref && !allowed.has(refKey(ref))) return undefined;
  const nested=isObject(value.reference) ? typedRef(value.reference) : undefined;
  if (nested && !allowed.has(refKey(nested)) && Object.keys(value).every(key=>['reference','reason','classification','image','itemId','title','summary','context','routeActivity','allUniverses','cta'].includes(key))) return undefined;
  return Object.fromEntries(Object.entries(value).flatMap(([key,node])=>{
    const result = project(node,allowed);
    return result === undefined ? [] : [[key,result]];
  }));
}

function words(node:unknown):number {
  if (typeof node === 'string') return node.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  if (Array.isArray(node)) return node.reduce((count,item)=>count+words(item),0);
  if (!isObject(node) || mediaRef(node) || typedRef(node)) return 0;
  return Object.entries(node).reduce((count,[key,value])=>count+(
    ['type','url','icon','variant','context','reference','classification','cta'].includes(key) ? 0 : words(value)
  ),0);
}

const cardFields = `a.id,a.slug,a.is_demo AS "isDemo",r.document->>'title' AS title,r.document->>'summary' AS summary,
 r.document->>'template' AS template,r.document->>'category' AS category,r.document->>'author' AS author,
 r.document->>'primaryUniverse' AS "primaryUniverse",r.document->'universes' AS universes,r.document->'seasons' AS seasons,
 (r.document->>'featured')::boolean AS featured,${publicArticleHero} AS hero,a.first_published_at AS "publishedAt",
 coalesce(r.published_at,r.updated_at) AS "updatedAt",r.minutes`;
const stateFields = `CASE WHEN a.archived_at IS NOT NULL THEN 'archived' WHEN a.published_revision IS NOT NULL THEN 'published' ELSE r.state END AS publication,
 CASE WHEN a.working_revision IS NOT NULL THEN r.state END AS "workingState",a.version`;
const blocks = `coalesce((SELECT jsonb_agg(b.block ORDER BY b.position) FROM adventure_article_blocks b
 WHERE b.article_id=a.id AND b.revision=r.number),'[]')`;
const category = (template:Doc['template']):Doc['category'] => ({
  'vehicle-review':'review','equipment-review':'review','adventure-story':'povesti','destination-guide':'destinatii','route-guide':'trasee','event-report':'povesti',
} as Partial<Record<Doc['template'],Doc['category']>>)[template] ?? 'ghid';

async function exampleFor(db:Connection,doc:Doc,demo:boolean) {
  if (!demo || !localDemoDatabaseEnabled()) return;
  const block=doc.blocks.find(b=>!b.hidden && b.type==='route-details' && b.content.example);
  if (block?.type!=='route-details' || !block.content.example || block.content.reference) return;
  const {rows:[row]}=await db.query('SELECT dataset FROM adventure_route_examples WHERE is_demo AND code=$1',[block.content.example]);
  const example=contract.exampleData.safeParse(row?.dataset);
  if (!example.success) return;
  const {points,stops}=example.data;
  if (stops[0].index || stops.at(-1)?.index!==points.length-1 || stops.some((s,i)=>i>0 && s.index<=stops[i-1].index)
    || points.some((p,i)=>i>0 && p.distance<=points[i-1].distance)) return;
  return example.data;
}

async function check(db:Connection, doc:Doc, demo:boolean, id:string) {
  const errors:string[] = [];
  const warnings:string[] = [];
  const invalid:string[] = [];
  for (const [values,message] of [
    [doc.blocks.map(block=>block.id),'Identificator de bloc duplicat.'],
    [doc.blocks.flatMap(block=>block.heading ? [block.anchor ?? 'sectiune-'+block.id] : []),'Ancoră de secțiune duplicată.'],
    [[doc.primaryUniverse,...doc.universes],'Univers duplicat.'],
    [doc.seasons,'Sezon duplicat.'],
  ] as const) if (new Set(values).size !== values.length) invalid.push(message);
  const ids = new Set(doc.blocks.filter(block=>block.heading && !block.hidden).map(block=>block.id));
  if (doc.highlights.some(highlight=>highlight.blockId && !ids.has(highlight.blockId))) invalid.push('Un reper indică o secțiune indisponibilă.');
  for (const b of doc.blocks) {
    if (b.hidden) continue;
    const links=b.type==='cta' || b.type==='conclusion' || b.type==='checklist'?[b.content.cta]:
      b.type==='products'?b.content.discovery?.map(i=>i.cta)??[]:
      b.type==='steps'||b.type==='feature-grid'?b.content.items.map(i=>i.link):
      b.type==='comparison-cards'||b.type==='equipment-cards'?b.content.items.map(i=>i.cta):[];
    if (links.some(link=>link?.blockId && !ids.has(link.blockId))) errors.push('Acțiunea indică o secțiune indisponibilă.');
  }
  const dailyTipIds = [...new Set(doc.blocks.flatMap(block =>
    block.type==='quote' && !block.hidden && block.content.dailyTipId ? [block.content.dailyTipId] : []))];
  if (dailyTipIds.length) {
    const {rowCount} = await db.query(`
      SELECT t.id FROM adventure_daily_tips t
      JOIN adventure_daily_tip_publications p ON p.tip_id=t.id AND p.version=t.published_version
      WHERE t.id=ANY($1::uuid[]) AND ${publicDailyTipVisibility} AND p.universe=$2`,
    [dailyTipIds,doc.primaryUniverse]);
    if (rowCount!==dailyTipIds.length)
      invalid.push('Alege sfaturi zilnice publicate pentru universul articolului.');
  }
  const refs = references(doc);
  if (refs.length > 600) invalid.push('Articolul poate avea cel mult 600 de referințe.');
  if (refs.some(ref=>ref.kind === 'article' && ref.id === id)) invalid.push('Articolul nu poate avea o relație cu el însuși.');
  const options = new Map((await resolveReferences(db,refs,demo)).map(option=>[refKey(option),option]));
  for (const ref of refs) {
    const option = options.get(refKey(ref));
    if (!option) invalid.push(`Referință indisponibilă: ${ref.kind} ${ref.id}`);
    else if (!option.href && ref.kind === 'media') errors.push(`Drepturi media neaprobate: ${option.title}`);
    else if (!option.href && ref.kind !== 'organiser') warnings.push(`Referința nu are destinație publică: ${option.title}`);
  }
  for (const [field,value] of Object.entries({ Rezumat:doc.summary, Autor:doc.author, 'Imagine principală':doc.hero,
    'Titlu SEO':doc.seoTitle, 'Descriere SEO':doc.seoDescription })) {
    if (!value) errors.push(`Completează câmpul „${field}”.`);
  }
  const visible = doc.blocks.filter(b=>!b.hidden);
  const gear=visible.flatMap(b=>b.type==='equipment-cards'?b.content.items:[]);
  const pairs=gear.flatMap(i=>(i.attributeIds??[]).map(id=>[i.category.id,id]));
  if (pairs.length) {
    const {rows}=await db.query<{category_id:string;attribute_id:string}>(`SELECT DISTINCT p.category_id,s.attribute_id
      FROM product_specifications s JOIN products p ON p.id=s.product_id
      JOIN product_attribute_definitions a ON a.id=s.attribute_id AND a.is_demo=p.is_demo
      WHERE (NOT p.is_demo OR $1) AND p.category_id=ANY($2::uuid[]) AND s.attribute_id=ANY($3::uuid[])`,
      [demo,pairs.map(p=>p[0]),pairs.map(p=>p[1])]);
    if (pairs.some(([c,a])=>!rows.some(r=>r.category_id===c && r.attribute_id===a)))
      invalid.push('Alege caracteristici din categoria echipamentului.');
  }
  const cards=visible.filter(b=>b.type==='comparison-cards'&&(b.content.presentation==='guide'||b.content.presentation==='use-cases'));
  for(const block of visible){
    if(!('fromCards' in block.content && block.content.fromCards))continue;
    if(cards.length!==1)errors.push('Alege un singur grup de carduri de ghid.');
    if(block.type==='comparison-table'){
      const keys=block.content.columns.map(c=>c.key);
      if(keys.includes(undefined)||new Set(keys).size!==keys.length||block.content.rows.length)
        errors.push('Alege chei de coloană unice și lasă rândurile generate din carduri.');
    }
  }
  for(const group of cards)if(group.type==='comparison-cards'){
    const keys=group.content.items.flatMap(card=>card.itemId?[card.itemId]:[]);
    if(new Set(keys).size!==keys.length)errors.push('Fiecare opțiune trebuie să aibă o identitate distinctă.');
    for(const card of group.content.items){
      if(card.criteria && new Set(card.criteria.map(c=>c.key)).size!==card.criteria.length)
        errors.push('Fiecare criteriu al cardului trebuie să aibă o cheie unică.');
    }
  }
  const collections=visible.filter(b=>b.type==='route-collection');
  if(collections.length>1) invalid.push('Alege o singură colecție pentru acest articol.');
  if(!collections.length && visible.some(b=>b.type==='collection-map')) errors.push('Adaugă o colecție pentru hartă.');
  for(const {content} of collections){
    if(!content.entries.length || content.entries.some(e=>{
      const ref=options.get(refKey(e.reference));
      return !ref?.href || (e.reference.kind==='route'
        ? !collectionAccess(doc.primaryUniverse,e.routeActivity,ref.route)
        : !!e.routeActivity);
    }))
      errors.push('Alege repere publicate și o activitate verificată pentru trasee. Pentru destinații lasă activitatea necompletată.');
  }
  const examples=visible.filter(b=>b.type==='route-details' && b.content.example);
  if (examples.length) {
    if (examples.length>1 || !await exampleFor(db,doc,demo) || visible.some(b=>b.type==='geography' && b.content.reference?.kind==='route'))
      invalid.push('Simularea este permisă numai local, fără asocierea unei rute reale.');
    warnings.push('Circuit fictiv. Lipsesc o rută aprobată, geometria și altitudinile verificate.');
  }
  const specs = visible.filter(b=>b.type==='product-specifications');
  const reviews = visible.filter(b=>b.type==='products' && (b.content.reviewed || b.content.category));
  if (specs.length>1 || reviews.length>1) errors.push('Alege un singur produs analizat și un singur tabel tehnic.');
  if ((doc.template==='equipment-review'||doc.template==='vehicle-review') && !demo && /\btest\b/i.test(doc.title)) {
    errors.push('Publicarea unui test necesită dovezi și aprobare editorială. Folosește un titlu de analiză documentară.');
  }
  const selected = specs[0]?.content.reference;
  const model = selected && options.get(refKey(selected));
  for (const entry of specs) {
    if (!model?.href || !entry.content.fields.length || entry.content.fields.some(field=>!model.specifications?.some(s=>s.attributeId===field.attributeId)))
      errors.push('Alege câmpuri publice din fișa produsului selectat.');
  }
  for (const block of visible) {
    const photos = block.type==='gallery' ? block.content.photos : block.type==='rich-text' && block.content.photoId ? [{photoId:block.content.photoId}] : [];
    if (photos?.some(photo=>!model?.photos?.some(p=>p.photoId===photo.photoId))) errors.push('Imaginea nu aparține produsului sau variantei analizate.');
    if (block.type!=='products') continue;
    const {reviewed,category,items} = block.content;
    for(const item of items)if(item.fitAttributeId&&!options.get(refKey(item.reference))?.specifications?.some(field=>field.attributeId===item.fitAttributeId))
      invalid.push('Alege un atribut de compatibilitate public din fișa accesoriului.');
    if (!reviewed && !category) continue;
    const primary = reviewed && options.get(refKey(reviewed));
    if (reviewed && (!primary?.href || (selected && refKey(selected)!==refKey(reviewed)))) errors.push('Verifică produsul analizat și referința fișei tehnice.');
    const group = primary?.categoryId ?? category?.id;
    if (category && category.id!==group) errors.push('Categoria diferă de cea a produsului analizat.');
    const seen = new Set([primary?.productId]);
    for (const item of items) {
      const alternative = options.get(refKey(item.reference));
      if (!alternative?.href || alternative.categoryId!==group || seen.has(alternative.productId)) errors.push('Alege alternative distincte, publice, din aceeași categorie.');
      seen.add(alternative?.productId);
    }
  }
  const images = await resolveMedia(db,references(doc),demo,true);
  if (doc.hero && !doc.hero.alt && !images.find(image=>image.mediaRef === doc.hero?.mediaRef)?.alt) errors.push('Adaugă text alternativ pentru imaginea principală.');
  if (!doc.blocks.some(block=>!block.hidden && words(block.content)>5)) errors.push('Adaugă conținut editorial înainte de publicare.');
  for (const block of doc.blocks.filter(item=>!item.hidden)) {
    const c = block.content;
    if (block.type==='feature-grid' && block.content.assessment &&
      [block.content.assessment,...block.content.items.flatMap(item=>[item.title,item.description])].some(t=>t && /\d/.test(t)))
      errors.push('Criteriile fără o evaluare aprobată nu pot conține note numerice.');
    if (('items' in c && !c.items.length && !('fromCards' in c && c.fromCards) && block.type !== 'related'
        && !(block.type==='gallery' && block.content.photos?.length)
        && !(block.type==='products' && (block.content.reviewed || block.content.category || block.content.discovery?.length || (block.content.fromChecklist && doc.blocks.some(b=>!b.hidden && b.type==='preparation'))))) ||
      ('paragraphs' in c && !c.paragraphs.length && !('sections' in c && c.sections?.length)) ||
      (block.type==='preparation' && (!block.content.groups.length || block.content.groups.some(g=>!g.entries.length))) ||
      (block.type === 'image' && !block.content.image) || (block.type === 'quote' && !block.content.quote && !block.content.dailyTipId) ||
      (block.type === 'comparison-table' && ((!block.content.rows.length && !block.content.fromCards && !block.content.specFields?.length) || !block.content.columns.length)) ||
      (block.type === 'video' && !block.content.url) || (block.type === 'cta' && !block.content.cta) ||
      (block.type === 'callout' && !block.content.text) ||
      (block.type === 'vehicle-specifications' && (!block.content.reference || !block.content.fields.length))) {
      errors.push(`Completează blocul „${block.heading ?? contract.library[block.type].label}” sau ascunde-l.`);
    }
  }
  return { invalid, errors:[...invalid,...errors], warnings };
}

async function persist(db:PoolClient,id:string,number:number,input:Draft,actor:string,source:string,hash?:string) {
  const { blocks:ordered,...metadata } = input.document;
  const minutes = Math.max(1,Math.ceil((words(input.document.summary)+ordered.filter(block=>!block.hidden)
    .reduce((total,block)=>total+words(block.heading)+words(block.content),0))/220));
  await db.query(`INSERT INTO adventure_article_revisions(article_id,number,state,document,notes,change_summary,created_by,source,manifest_hash,minutes,proposed_slug)
    VALUES ($1,$2,'draft',$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT (article_id,number) DO UPDATE SET document=excluded.document,notes=excluded.notes,
      change_summary=excluded.change_summary,source=excluded.source,manifest_hash=excluded.manifest_hash,proposed_slug=excluded.proposed_slug,
      minutes=excluded.minutes,updated_at=now() WHERE adventure_article_revisions.state='draft'`,
  [id,number,metadata,input.notes??null,input.changeSummary??null,actor,source,hash??null,minutes,input.proposedSlug??null]);
  await db.query(`DELETE FROM adventure_article_blocks WHERE article_id=$1 AND revision=$2 AND NOT(id=ANY($3::uuid[]))`,
  [id,number,ordered.map(block=>block.id)]);
  if (ordered.length) await db.query(`INSERT INTO adventure_article_blocks(article_id,revision,id,position,block)
    SELECT $1,$2,(item->>'id')::uuid,(ordinality-1)::int,item FROM jsonb_array_elements($3::jsonb) WITH ORDINALITY AS entry(item,ordinality)
    ON CONFLICT (article_id,revision,id) DO UPDATE SET position=excluded.position,block=excluded.block,updated_at=now()
    WHERE (adventure_article_blocks.position,adventure_article_blocks.block) IS DISTINCT FROM (excluded.position,excluded.block)`,
  [id,number,JSON.stringify(ordered)]);
  await db.query('DELETE FROM adventure_article_references WHERE article_id=$1 AND revision=$2',[id,number]);
  await db.query(`INSERT INTO adventure_article_references(article_id,revision,kind,target_id)
    SELECT $1,$2,kind,id FROM jsonb_to_recordset($3::jsonb) AS x(kind text,id uuid)`,
  [id,number,JSON.stringify(references(input.document))]);
}

async function working(db:Connection,id:string,demo:boolean,lock=false,number?:number) {
  const { rows:[row] } = await db.query<Working>(`SELECT a.*,r.state,r.document||jsonb_build_object('blocks',${blocks}) AS content,
    r.notes,r.change_summary,r.proposed_slug FROM adventure_articles a JOIN adventure_article_revisions r ON r.article_id=a.id
    AND r.number=coalesce($3,a.working_revision,a.published_revision)
    WHERE a.id=$1 AND ($2 OR NOT a.is_demo) ${lock?'FOR UPDATE OF a':''}`,[id,demo,number??null]);
  if (!row) throw new NotFoundException('Articolul nu este disponibil.');
  return row;
}

async function nextNumber(db:PoolClient,id:string) {
  const {rows:[row]} = await db.query<{number:number}>('SELECT coalesce(max(number),0)+1 AS number FROM adventure_article_revisions WHERE article_id=$1',[id]);
  return row.number;
}
async function setWorking(db:PoolClient,id:string,number:number,actor:string) {
  await db.query(`UPDATE adventure_articles SET working_revision=$2,updated_by=$3,updated_at=now(),version=version+1 WHERE id=$1`,
  [id,number,actor]);
}

@Injectable()
export class AdventureEditorial {
  constructor(private readonly db:Database) {}

  list(filter:Query, staff=false) {
    const demo = staff ? demoContentEnabled() : publishedEditorialDemoEnabled();
    return paged<Card>(this.db.pool,`SELECT ${cardFields}${staff ? ','+stateFields : ''}
      FROM adventure_articles a JOIN adventure_article_revisions r ON r.article_id=a.id
        AND r.number=${staff ? 'coalesce(a.working_revision,a.published_revision)' : 'a.published_revision'}
      WHERE ($1 OR NOT a.is_demo) ${staff ? '' : 'AND a.archived_at IS NULL'}
      AND ($2::text IS NULL OR r.document->>'primaryUniverse'=$2 OR r.document->'universes' ? $2)
      AND ($3::text IS NULL OR r.document->'seasons' ? $3)
      AND ($4::text IS NULL OR r.document->>'template'=$4)
      AND ($5::text IS NULL OR CASE WHEN a.archived_at IS NOT NULL THEN 'archived' WHEN a.published_revision IS NOT NULL THEN 'published' ELSE r.state END=$5)
      AND ($6::text IS NULL OR r.document->>'category'=$6)
      AND ($7::boolean IS NULL OR (r.document->>'featured')::boolean=$7)
      AND ($8::boolean IS NULL OR a.is_demo=$8)
      AND ($9::text IS NULL OR strpos(lower(concat_ws(' ',r.document->>'title',r.document->>'summary',a.slug,r.document->>'tags')),lower($9))>0)
      AND ($10::text IS NULL OR strpos(lower(r.document->>'author'),lower($10))>0)
      AND ($11::uuid IS NULL OR EXISTS (SELECT 1 FROM adventure_article_references rel
        WHERE rel.article_id=a.id AND rel.revision=r.number AND rel.target_id=$11 AND rel.kind IN ('experience','event','destination','route','session','product','category','variant','vehicle','configuration'))) `,
    [demo,filter.universe??null,filter.season??null,filter.template??null,filter.publication??null,filter.category??null,
      filter.featured??null,filter.demo??null,filter.q??null,filter.author??null,filter.relatedTo??null],
    filter,filter.sort === 'recent' ? '"updatedAt" DESC' : 'featured DESC,"updatedAt" DESC');
  }

  async redirect(slug:string) {
    const {rows:[target]} = await this.db.pool.query<{slug:string}>(`SELECT a.slug FROM adventure_article_slugs h
      JOIN adventure_articles a ON a.id=h.article_id WHERE h.slug=$1 AND a.slug<>h.slug
      AND a.published_revision IS NOT NULL AND a.archived_at IS NULL AND ($2 OR NOT a.is_demo)`,[slug,publishedEditorialDemoEnabled()]);
    return {slug:target?.slug??null};
  }

  async create(actor:string,input:z.infer<typeof contract.create>) {
    const id = randomUUID();
    return commercialWrite(this.db,actor,'adventure.article.create',id,async db=>{
      const placement:Partial<Record<keyof typeof contract.library,'wide'|'side'|'sidebar'>> = input.template==='equipment-review'
        ? {'feature-grid':'side','product-specifications':'sidebar',gallery:'sidebar',products:'wide',conclusion:'wide'}
        : input.template==='route-collection-guide' ? {'collection-map':'sidebar',checklist:'sidebar',cta:'sidebar'}
        : input.template==='adventure-story' ? {facts:'sidebar',gallery:'sidebar',cta:'sidebar'}
        : input.template==='adventure-preparation-guide' ? {products:'wide',checklist:'wide'} : {};
      const ordered = contract.templates[input.template].slice(1).map(value=>{
        const type = value as keyof typeof contract.library;
        return contract.block.parse({ id:randomUUID(),type,schemaVersion:1,placement:placement[type],heading:input.template==='adventure-story' && (type==='quote'||type==='cta')?undefined:contract.library[type].label,
          content:type==='products' && input.template==='adventure-preparation-guide'?{items:[],fromChecklist:true,carousel:true}:contract.library[type].initial });
      });
      const document = contract.document.parse({ title:input.title, template:input.template,
        ...(input.template==='route-collection-guide'?{composition:'magazine',sidebar:[]}:{}),
        primaryUniverse:input.primaryUniverse, category:category(input.template), universes:[],seasons:[],tags:[],
        featured:false,highlights:[],relationships:[],blocks:ordered });
      await db.query('INSERT INTO adventure_articles(id,slug,created_by,updated_by) VALUES ($1,$2,$3,$3)',[id,input.slug,actor]);
      await persist(db,id,1,{document},actor,'km0');
      await db.query('UPDATE adventure_articles SET working_revision=1 WHERE id=$1',[id]);
      return {id};
    });
  }

  async save(actor:string,id:string,input:z.infer<typeof contract.edit>) {
    return commercialWrite(this.db,actor,'adventure.article.edit',id,async db=>{
      const row = await working(db,id,developmentDemoContentEnabled(),true);
      checkRevision(input.expectedVersion,row.version);
      if (row.archived_at || row.state === 'review') throw new ConflictException('Redeschide ciorna înainte de editare.');
      const validation = await check(db,input.document,row.is_demo,id);
      if (validation.invalid.length) throw new BadRequestException(validation.invalid);
      const number = row.working_revision ?? await nextNumber(db,id);
      if (input.proposedSlug && input.proposedSlug!==row.slug &&
        (await db.query('SELECT 1 FROM adventure_article_slugs WHERE slug=$1',[input.proposedSlug])).rowCount)
        throw new ConflictException('Această adresă este deja folosită.');
      await persist(db,id,number,input,actor,'km0');
      await setWorking(db,id,number,actor);
      return {id};
    });
  }

  async import(actor:string,input:z.infer<typeof contract.manifest>,dryRun:boolean) {
    const dry = async (db:Connection,id:string) => {
      const { errors,warnings,invalid } = await check(db,input.document,input.isDemo??false,id);
      return { errors:invalid, warnings:[...warnings,...errors.filter(error=>!invalid.includes(error))] };
    };
    if (input.isDemo && !localDemoDatabaseEnabled()) throw new BadRequestException('Importul demonstrativ este disponibil numai în baza locală.');
    const id = randomUUID();
    if (dryRun) {
      const {rows:[previous]} = await this.db.pool.query<{id:string}>(
        'SELECT id FROM adventure_articles WHERE external_key=$1 AND is_demo=$2',[input.externalKey,input.isDemo??false]);
      const review = await dry(this.db.pool,previous?.id ?? id);
      const conflict = await this.db.pool.query(`SELECT 1 FROM adventure_articles a
        WHERE (external_key=$1 AND (is_demo<>$3 OR slug NOT IN ($2,coalesce($4,$2))))
        OR (external_key IS DISTINCT FROM $1 AND EXISTS (SELECT 1 FROM adventure_article_slugs h
          WHERE h.article_id=a.id AND h.slug IN ($2,$4)))`,[input.externalKey,input.slug,input.isDemo??false,input.previousSlug??null]);
      if (conflict.rowCount) review.errors.push('Slugul sau cheia externă aparține unui alt articol.');
      return review;
    }
    return this.db.transaction(async db=>{
      await db.query("SELECT pg_advisory_xact_lock(hashtext('adventure editorial import'),hashtext($1))",[input.externalKey]);
      const {rows:[previous]} = await db.query<{id:string;slug:string;is_demo:boolean;archived_at:Date|null;working_revision:number|null;state:string;manifest_hash:string|null}>(`
        SELECT a.id,a.slug,a.is_demo,a.archived_at,a.working_revision,r.state,r.manifest_hash FROM adventure_articles a
        LEFT JOIN adventure_article_revisions r ON r.article_id=a.id AND r.number=coalesce(a.working_revision,a.published_revision)
        WHERE a.external_key=$1 FOR UPDATE OF a`,[input.externalKey]);
      if (previous && ((previous.slug!==input.slug && previous.slug!==input.previousSlug) || previous.is_demo!==Boolean(input.isDemo))) throw new ConflictException('Cheia externă are alt slug sau altă clasificare.');
      const articleId = previous?.id ?? id;
      const review = await dry(db,articleId);
      if (review.errors.length) throw new BadRequestException(review.errors);
      const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
      if (hash === previous?.manifest_hash) return {...review,id:articleId,unchanged:true};
      if (previous && (!previous.manifest_hash || previous.working_revision)) throw new ConflictException('Importul ar suprascrie o revizie manuală sau în lucru.');
      if (previous?.archived_at || previous?.state === 'review') throw new ConflictException('Redeschide articolul înainte de import.');
      const initial = previous?.slug ?? input.previousSlug ?? input.slug;
      const reserved = await db.query('SELECT 1 FROM adventure_article_slugs WHERE slug=ANY($1::text[]) AND article_id<>$2',
        [[initial,input.slug],articleId]);
      if (reserved.rowCount) throw new ConflictException('Adresa este deja folosită.');
      if (!previous) {
        const result = await db.query(`INSERT INTO adventure_articles(id,slug,external_key,is_demo,created_by,updated_by)
          VALUES ($1,$2,$3,$4,$5,$5) ON CONFLICT (slug) DO NOTHING`,[id,initial,input.externalKey,input.isDemo??false,actor]);
        if (!result.rowCount) throw new ConflictException('Slugul este deja utilizat.');
      }
      const number = previous?.working_revision ?? await nextNumber(db,articleId);
      await persist(db,articleId,number,{...input,proposedSlug:initial===input.slug?undefined:input.slug},actor,input.source,hash);
      await setWorking(db,articleId,number,actor);
      await writeAudit(db,actor,'adventure.article.import',articleId);
      return {...review,id:articleId,unchanged:false};
    });
  }

  async lifecycle(actor:string,id:string,input:z.infer<typeof contract.lifecycle>) {
    return commercialWrite(this.db,actor,'adventure.article.'+input.action,id,async db=>{
      const row = await working(db,id,developmentDemoContentEnabled(),true);
      checkRevision(input.expectedVersion,row.version);
      const revision = row.working_revision;
      if (input.action === 'archive') {
        await db.query('UPDATE adventure_articles SET archived_at=now() WHERE id=$1',[id]);
      } else if (input.action === 'restore') {
        if (!input.revision) throw new BadRequestException('Selectează o revizie.');
        const source = await working(db,id,developmentDemoContentEnabled(),false,input.revision);
        const number = await nextNumber(db,id);
        if (revision) await db.query("UPDATE adventure_article_revisions SET state='archived' WHERE article_id=$1 AND number=$2",[id,revision]);
        await persist(db,id,number,{document:source.content,notes:source.notes??undefined,changeSummary:'Restaurare revizie '+input.revision},actor,'restore');
        await db.query('UPDATE adventure_articles SET working_revision=$2 WHERE id=$1',[id,number]);
      } else if (input.action === 'reopen') {
        if (revision) await db.query(`UPDATE adventure_article_revisions SET state='draft',reviewed_at=NULL,reviewed_by=NULL
          WHERE article_id=$1 AND number=$2`,[id,revision]);
        if (row.archived_at) await db.query('UPDATE adventure_articles SET archived_at=NULL,published_revision=NULL WHERE id=$1',[id]);
        if (!revision && row.archived_at) {
          const number = await nextNumber(db,id);
          await persist(db,id,number,{document:row.content},actor,'reopen');
          await db.query('UPDATE adventure_articles SET working_revision=$2 WHERE id=$1',[id,number]);
        }
      } else {
        const expected = input.action === 'submit' ? 'draft' : 'review';
        if (!revision || row.state !== expected || row.archived_at) throw new ConflictException('Tranziția editorială nu este disponibilă.');
        const validation = await check(db,row.content,row.is_demo,id);
        if (validation.errors.length) throw new BadRequestException(validation.errors);
        if (input.action === 'submit') {
          await db.query("UPDATE adventure_article_revisions SET state='review' WHERE article_id=$1 AND number=$2",[id,revision]);
        } else {
          if (row.is_demo && !localDemoDatabaseEnabled()) throw new BadRequestException('Publicarea demonstrativă este disponibilă numai local.');
          if (row.proposed_slug && row.proposed_slug!==row.slug) {
            await db.query('UPDATE adventure_articles SET slug=$2 WHERE id=$1',[id,row.proposed_slug]);
            await writeAudit(db,actor,'adventure.article.rename',id);
          }
          await db.query(`UPDATE adventure_article_revisions SET state='published',published_at=now(),published_by=$3,reviewed_at=now(),reviewed_by=$3
            WHERE article_id=$1 AND number=$2`,[id,revision,actor]);
          await db.query(`UPDATE adventure_articles SET published_revision=$2,working_revision=NULL,first_published_at=coalesce(first_published_at,now()) WHERE id=$1`,[id,revision]);
        }
      }
      await db.query('UPDATE adventure_articles SET version=version+1,updated_at=now(),updated_by=$2 WHERE id=$1',[id,actor]);
      return {id};
    });
  }

  async staff(id:string) {
    return this.db.transaction(async db=>{
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const row = await working(db,id,demoContentEnabled());
      const {rows:[card]} = await db.query(`SELECT ${cardFields},${stateFields} FROM adventure_articles a
        JOIN adventure_article_revisions r ON r.article_id=a.id AND r.number=coalesce(a.working_revision,a.published_revision)
        WHERE a.id=$1`,[id]);
      const {rows:revisions} = await db.query(`SELECT r.number,r.state,r.created_at AS "createdAt",s.display_name AS author,
        r.change_summary AS "changeSummary",r.published_at AS "publishedAt",r.reviewed_at AS "reviewedAt"
        FROM adventure_article_revisions r JOIN staff_accounts s ON s.id=r.created_by WHERE r.article_id=$1 ORDER BY r.number DESC`,[id]);
      const history = await db.query<{slug:string}>('SELECT slug FROM adventure_article_slugs WHERE article_id=$1 AND slug<>$2 ORDER BY registered_at DESC',[id,row.slug]);
      return { ...card,slugHistory:history.rows.map(item=>item.slug),draft:{proposedSlug:row.working_revision?row.proposed_slug??undefined:undefined,document:row.content,notes:row.notes??undefined,changeSummary:row.change_summary??undefined},
        workingRevision:row.working_revision,publishedRevision:row.published_revision,revisions,
        validation:await check(db,row.content,row.is_demo,id) };
    });
  }

  lookup(query:z.infer<typeof contract.refQuery>) {
    return referenceSearch(this.db.pool,query,query.demo === 'true' && demoContentEnabled());
  }

  async detail(key:string,preview=false,number?:number) {
    const db = this.db.pool;
    const demo = preview ? demoContentEnabled() : publishedEditorialDemoEnabled();
    const {rows:[row]} = await db.query<Card & {content:Doc}>(`SELECT ${cardFields},r.number AS revision,r.document||jsonb_build_object('blocks',${blocks}) AS content
      FROM adventure_articles a JOIN adventure_article_revisions r ON r.article_id=a.id
      AND r.number=${preview ? 'coalesce($3::int,a.working_revision,a.published_revision)' : 'a.published_revision'}
      WHERE ${preview?'a.id=$1':'a.slug=$1 AND a.archived_at IS NULL'} AND ($2 OR NOT a.is_demo)`,
    preview?[key,demo,number??null]:[key,demo]);
    if (!row) throw new NotFoundException();
    const {content,...card} = row;
    const visible = {...content,blocks:content.blocks.filter(block=>!block.hidden)};
    const refs = references(visible);
    const [options,media] = await Promise.all([resolveReferences(db,refs,row.isDemo && (preview || localDemoDatabaseEnabled())),resolveMedia(db,refs,row.isDemo,preview)]);
    const example=await exampleFor(db,visible,row.isDemo);
    const collection=visible.blocks.find(block=>block.type==='route-collection');
    const visibleOptions = options.filter(option=>{
      if (!option.href || option.kind==='media') return false;
      if (option.kind!=='route' || !collection) return true;
      const entry=collection.content.entries.find(e=>e.reference.kind==='route' && e.reference.id===option.id);
      return !entry || collectionAccess(visible.primaryUniverse,entry.routeActivity,option.route);
    });
    const allowed = new Set([...visibleOptions.map(refKey),...media.map(asset=>'media:'+asset.mediaRef)]);
    const document = preview ? visible : project(visible,allowed) as Doc;
    // Avoid exposing unselected product attributes or unrelated colour assets.
    const fields = new Map<string, Set<string>>();
    for (const block of visible.blocks) {
      if (block.type==='product-specifications' && block.content.reference) {
        const key = refKey(block.content.reference);
        fields.set(key,new Set([...(fields.get(key)??[]), ...block.content.fields.map(f=>f.attributeId)]));
      }
      if (block.type==='products') for (const item of block.content.items) {
        if (!item.reference || !item.fitAttributeId) continue;
        const key = refKey(item.reference);
        fields.set(key,new Set([...(fields.get(key)??[]), item.fitAttributeId]));
      }
    }
    const photos = visible.blocks.flatMap(b=>b.type==='gallery'?b.content.photos??[]:b.type==='rich-text' && b.content.photoId?[{photoId:b.content.photoId}]:[]);
    const product = visible.blocks.find(b=>b.type==='product-specifications');
    for (const ref of visibleOptions) {
      const attributes = fields.get(refKey(ref));
      if (attributes) ref.specifications=ref.specifications?.filter(s=>attributes.has(s.attributeId));
      else delete ref.specifications;
      if (product?.type!=='product-specifications' || !product.content.reference || refKey(product.content.reference)!==refKey(ref)) {
        delete ref.photos;
        continue;
      }
      ref.photos=ref.photos?.filter(p=>photos.some(photo=>photo.photoId===p.photoId));
    }
    const selected = document.blocks.flatMap(b=>b.type==='related'?b.content.items.flatMap(i=>i.reference?[i.reference.id]:[]):[]);
    const preferred = selected.length ? selected : refs.filter(ref=>ref.kind === 'article').map(ref=>ref.id);
    const {rows:related} = await db.query<Card>(`SELECT ${cardFields}
      FROM adventure_articles a JOIN adventure_article_revisions r ON r.article_id=a.id AND r.number=a.published_revision
      WHERE a.id<>$1 AND a.archived_at IS NULL AND ($2 OR NOT a.is_demo)
      AND (a.id=ANY($3::uuid[]) OR r.document->>'primaryUniverse'=$4 OR r.document->'universes' ? $4)
      ORDER BY array_position($3::uuid[],a.id) NULLS LAST,
       (r.document->>'category'=$5) DESC,(r.document->'seasons' ?| $6::text[]) DESC,a.updated_at DESC,a.id LIMIT 6`,
    [card.id,demo,preferred,card.primaryUniverse,card.category,card.seasons]);
    return { ...card,hero:media.find(asset=>asset.mediaRef===visible.hero?.mediaRef)??null,document,
      example,references:visibleOptions,media,related };
  }
}
