import {BadRequestException} from '@nestjs/common';
import type {Pool,PoolClient} from 'pg';
import {z} from 'zod';
import {canonicalId,label,slug} from '../../core/commercial';

const web=z.url({protocol:/^https$/}).max(1500).refine(s=>!new URL(s).username&&!new URL(s).password);
const prose=z.string().trim().max(3000);
const state=z.enum(['draft','verified','published']);
const universe=z.enum(['moto','velo','atv-ssv','snow','marine']);
const target=z.strictObject({
  modelId:canonicalId,year:z.number().int().min(1880).max(2200).nullable(),variantId:canonicalId.nullable(),
  evidence:web.nullable(),condition:prose,state,
});
export const technology=z.strictObject({
  id:canonicalId,name:label,category:label,universe,position:z.number().int().min(0).max(999),
  summary:prose.max(260),explanation:prose,principle:prose,benefits:prose,limitations:prose,
  source:web.nullable(),edition:prose.max(200),checked:z.iso.date().nullable(),state,
  photo:canonicalId.nullable(),alt:prose.max(250),focus:z.enum(['frame','front','middle','full']),
  diagram:canonicalId.nullable(),caption:prose.max(250),links:z.array(target).max(100)
});
export const experience=z.strictObject({
  ownership:z.strictObject({
    universe,state,source:web.nullable(),market:prose.max(100),summary:prose,warranty:prose,
    workshop:canonicalId.nullable(),warrantyPhoto:canonicalId.nullable(),
    maintenance:z.array(label).max(8),faq:z.array(z.strictObject({question:label,answer:prose.min(1)})).max(10)
  }).optional(),
  history:prose,historyUrl:web.nullable(),philosophy:prose,philosophyUrl:web.nullable(),
  photo:canonicalId.nullable(),historyPhoto:canonicalId.nullable(),crop:z.boolean(),
  cards:z.array(z.strictObject({universe,segment:label,photo:canonicalId})).max(60),
  articles:z.array(slug).max(4),intro:prose.max(500),technologies:z.array(technology).max(60)
});
export type Experience=z.infer<typeof experience>;
export const catalogueOption=z.object({
  id:canonicalId,name:z.string(),slug,universe,discipline:z.string().nullable(),photo:canonicalId.nullable(),
  variants:z.array(z.object({id:canonicalId,year:z.number().nullable(),label:z.string()})),
  years:z.array(z.number())
});
type Option=z.infer<typeof catalogueOption>;

// All asset references are re-resolved against the same manufacturer and public model revision.
export async function experienceOptions(db:Pool|PoolClient,id:string,ids?:string[]){
  const {rows}=await db.query<Option>(`SELECT v.id,v.model AS name,v.slug,v.universe,v.discipline,a.id AS photo,
    ARRAY(SELECT model_year FROM vehicle_model_years WHERE vehicle_id=v.id) AS years,
    coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'label',w.label,'year',w.model_year)
      ORDER BY w.model_year DESC,w.label) FROM vehicle_variants w WHERE w.vehicle_id=v.id
      AND w.publication_state='published' AND NOT w.is_demo),'[]') AS variants
    FROM vehicles v LEFT JOIN showroom_assets a ON a.vehicle_id=v.id AND a.id::text=v.profile->>'assetId'
      AND a.visibility='public' AND a.kind='image' AND a.completed_at IS NOT NULL AND a.object_key IS NOT NULL
      AND a.archived_at IS NULL AND a.superseded_at IS NULL
    WHERE v.manufacturer_id=$1 AND NOT v.is_demo AND v.published_at IS NOT NULL AND v.archived_at IS NULL
      AND ($2::uuid[] IS NULL OR v.id=ANY($2) OR a.id=ANY($2))
    ORDER BY v.model,v.id`,[id,ids??null]);
  return rows;
}

function applies(m:Option|undefined,link:z.infer<typeof target>,scope:string){
  return m && m.universe===scope && (link.variantId
    ? m.variants.some(v=>v.id===link.variantId&&(!link.year||v.year===link.year))
    : !link.year||m.years.includes(link.year)||m.variants.some(v=>v.year===link.year));
}
export function checkExperience(data:Experience,options:Option[],universes:string[]){
  const issue=(msg:string)=>{throw new BadRequestException(msg)};
  const unique=(keys:string[])=>{if(new Set(keys).size!==keys.length)issue('Duplicate manufacturer association')};
  unique(data.technologies.map(t=>t.id));
  unique(data.technologies.map(t=>t.universe+'/'+t.name.toLowerCase()));
  unique(data.cards.map(c=>c.universe+'/'+c.segment));
  unique(data.articles);
  if(data.ownership&&(!universes.includes(data.ownership.universe)||
     (data.ownership.state!=='draft'&&(!data.ownership.source||!data.ownership.market))))issue('Missing service evidence');
  const media=[data.ownership?.workshop,data.ownership?.warrantyPhoto,data.photo,data.historyPhoto,...data.cards.map(c=>c.photo)];
  for(const t of data.technologies){
    if(!universes.includes(t.universe))issue('Invalid technology universe');
    if(t.state!=='draft'&&(!t.source||!t.checked||t.checked>new Date().toISOString().slice(0,10)||
      !t.summary||!t.explanation||!t.principle||!t.benefits||!t.limitations))issue('Incomplete technical evidence');
    if((t.photo&&!t.alt)||(t.diagram&&!t.caption))issue('Missing technical image description');
    media.push(t.photo,t.diagram);
    unique(t.links.map(l=>[l.modelId,l.variantId||l.year||'*'].join('/')));
    for(const l of t.links){
      if(!applies(options.find(m=>m.id===l.modelId),l,t.universe))issue('Invalid model, year or configuration');
      if(l.state!=='draft'&&(!l.evidence||!l.condition))issue('Missing applicability evidence');
      if(l.state==='published'&&t.state!=='published')issue('Unpublished technology');
    }
  }
  if(media.some(id=>id&&!options.some(m=>m.photo===id)))issue('Invalid manufacturer photo');
}

// Explicit allow-list. Evidence, verification metadata and unpublished links stay in KM0.
export function projectExperience(data:Experience,options:Option[],scope:string){
  const image=(id:string|null)=>id&&options.some(m=>m.photo===id&&m.universe===scope)?'showroom/'+id:undefined;
  const technologies=data.technologies.filter(t=>t.universe===scope&&t.state==='published'&&t.source&&t.checked&&
    t.checked<=new Date().toISOString().slice(0,10)&&t.summary&&t.explanation&&t.principle&&t.benefits&&t.limitations)
    .sort((a,b)=>a.position-b.position).map(t=>({
      name:t.name,category:t.category,summary:t.summary,explanation:t.explanation,principle:t.principle,
      benefits:t.benefits,limitations:t.limitations,photo:image(t.photo),alt:t.alt,focus:t.focus,
      diagram:image(t.diagram),caption:t.caption,
      models:t.links.flatMap(l=>{
        const m=options.find(m=>m.id===l.modelId);
        if(!m||!l.evidence||!l.condition||l.state!=='published'||!applies(m,l,scope))return [];
        const variant=m.variants.find(v=>v.id===l.variantId);
        return [{slug:m.slug,name:m.name,discipline:m.discipline,photo:image(m.photo),year:l.year??variant?.year,
          configuration:variant?.label,condition:l.condition}];
      })
    }));
  const service=data.ownership;
  const ownership=service?.state==='published'&&service.universe===scope&&service.source&&service.market?
    {summary:service.summary,warranty:service.warranty,market:service.market,source:service.source,
      workshop:image(service.workshop),warrantyPhoto:image(service.warrantyPhoto),maintenance:service.maintenance,faq:service.faq}:undefined;
  return {ownership,history:data.history,historyUrl:data.historyUrl,philosophy:data.philosophy,philosophyUrl:data.philosophyUrl,
    photo:image(data.photo),historyPhoto:image(data.historyPhoto),crop:data.crop,articles:data.articles,
    cards:data.cards.filter(c=>c.universe===scope).map(c=>({segment:c.segment,photo:image(c.photo)})),
    intro:technologies.length?data.intro:undefined,technologies};
}

export async function publishedExperience(db:Pool,slug:string,scope:string){
  const {rows:[row]}=await db.query(`SELECT id,profile->'experience' AS content FROM manufacturers
    WHERE slug=$1 AND NOT is_demo AND archived_at IS NULL AND published_at IS NOT NULL`,[slug]);
  const parsed=experience.safeParse(row?.content);
  if(!parsed.success)return;
  const data=parsed.data;
  const ids=[data.ownership?.workshop??null,data.ownership?.warrantyPhoto??null,data.photo,data.historyPhoto,...data.cards.map(c=>c.photo),...data.technologies
    .filter(t=>t.state==='published'&&t.universe===scope).flatMap(t=>[t.photo,t.diagram,...t.links.map(l=>l.modelId)])];
  return projectExperience(data,await experienceOptions(db,row.id,ids.filter((v):v is string=>!!v)),scope);
}
