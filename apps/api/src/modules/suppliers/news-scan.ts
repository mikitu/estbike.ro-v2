import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../core/database';
import { observation } from './news';

export const snapshot = z.strictObject({
  scope:z.string().trim().min(2).max(100), observed:z.iso.datetime({offset:true}),
  complete:z.boolean(), entries:z.array(observation).min(1).max(150000),
});
type Item=z.infer<typeof observation>;
type Snapshot=z.infer<typeof snapshot>;
type Change={sku:string;kind:string;previous:Item|null;proposed:Item|null};

function barcode(value?:string) {
  if (!value || !/^(?:\d{8}|\d{12,14})$/.test(value) || /^0+$/.test(value)) return;
  const sum=[...value].reverse().reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0);
  return sum%10===0 ? value.padStart(14,'0') : undefined;
}

export function compare(feed:Snapshot, prior:Item[], catalogue:Item[], allCodes:string[]) {
  const existing=new Map(catalogue.map(x=>[x.sku,x]));
  const previous=new Map(prior.map(x=>[x.sku,x]));
  const codes=new Set(allCodes.map(barcode).filter(Boolean));
  const models=new Set([...prior,...catalogue].filter(x=>x.model).map(x=>x.model));
  const next=new Map<string,Item>();
  const duplicates=new Set<string>();
  const gtins=new Map<string,string>();
  for (const row of feed.entries) {
    if (next.has(row.sku)) duplicates.add(row.sku);
    next.set(row.sku,row);
    const gtin=barcode(row.gtin);
    if (gtin) {
      const other=gtins.get(gtin);
      if (other && other!==row.sku) {duplicates.add(other);duplicates.add(row.sku);}
      gtins.set(gtin,row.sku);
    }
  }
  const changes:Change[]=[];
  for (const [sku,row] of next) {
    const old=previous.get(sku);
    const known=existing.get(sku);
    const gtin=barcode(row.gtin);
    const conflict=duplicates.has(sku) || (known && (known.type!==row.type ||
      (gtin && barcode(known.gtin) && gtin!==barcode(known.gtin)))) ||
      (!known && gtin && codes.has(gtin));
    const changed=old && JSON.stringify(observation.parse(old))!==JSON.stringify(row);
    if (!conflict && !changed && (known || old)) continue;
    const kind=conflict?'duplicate':changed?'changed':row.model && models.has(row.model)?'variant':
      row.type==='bike'?'model':'product';
    changes.push({sku,kind,previous:old??known??null,proposed:row});
  }
  if (feed.complete) {
    for (const [sku,row] of previous) if (!next.has(sku)) changes.push({sku,kind:'missing',previous:row,proposed:null});
  } else {
    for (const [sku,row] of previous) if (!next.has(sku)) next.set(sku,row);
  }
  return {changes,entries:[...next.values()]};
}

export async function scan(db:Database, supplier:string, feed:Snapshot, notice?:string) {
  const at=new Date(feed.observed);
  if (at.getTime()>Date.now()+60000) throw Error('future');
  return db.transaction(async c=>{
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',['news:'+supplier]);
    const {rows:[base]}=await c.query('SELECT entries,observed_at FROM supplier_news_baselines WHERE supplier_id=$1 AND scope=$2',[supplier,feed.scope]);
    if (base && at<base.observed_at) throw Error('older');
    const {rows:catalogue}=await c.query<Item>(`
      SELECT k.supplier_sku sku,v.model AS name,'bike' AS type,k.gtin
      FROM showroom_supplier_skus k JOIN showroom_supplier_models m ON m.source_id=k.model_source_id
      JOIN vehicles v ON v.id=m.vehicle_id WHERE k.supplier_id=$1 AND NOT v.is_demo
      UNION ALL SELECT m.supplier_sku,p.name,'product',v.gtin FROM catalogue_supplier_mappings m
      JOIN product_variants v ON v.id=m.variant_id JOIN products p ON p.id=v.product_id
      WHERE m.supplier_id=$1 AND NOT v.is_demo AND NOT p.is_demo`,[supplier]);
    const {rows:gtins}=await c.query('SELECT gtin FROM showroom_supplier_skus WHERE gtin IS NOT NULL UNION SELECT gtin FROM product_variants WHERE NOT is_demo AND gtin IS NOT NULL');
    const prior:Item[]=base?.entries??[];
    const reduced=feed.complete && feed.entries.length<prior.length*0.8;
    const complete=feed.complete&&!reduced;
    const {changes,entries}=compare({...feed,complete},prior,catalogue.map(x=>({...x,gtin:x.gtin||undefined})),gtins.map(x=>x.gtin));
    const id=randomUUID();
    await c.query(`INSERT INTO supplier_news_runs (id,supplier_id,observed_at,scope,status,line_count,issue)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`,[id,supplier,at,feed.scope,complete?'complete':'partial',feed.entries.length,
      notice??(reduced?'Scădere de peste 20%. Absențele necesită verificare.':null)]);
    // Decisions are immutable. Supersede the old version if a SKU changes or returns.
    const delta=JSON.stringify(changes);
    await c.query(`UPDATE supplier_news n SET superseded_at=now()
      FROM jsonb_to_recordset($3::jsonb) x(sku text,proposed jsonb,kind text)
      WHERE n.supplier_id=$1 AND n.scope=$2 AND n.superseded_at IS NULL AND x.sku=n.sku
        AND (n.proposed IS DISTINCT FROM x.proposed OR n.kind<>x.kind)`,[supplier,feed.scope,delta]);
    await c.query(`UPDATE supplier_news n SET superseded_at=now()
      WHERE n.supplier_id=$1 AND n.scope=$2 AND n.superseded_at IS NULL
        AND ((n.kind='missing' AND n.sku=ANY($3::text[]))
          OR (n.kind IN ('model','product','variant') AND n.sku=ANY($4::text[]))
          OR (n.kind='duplicate' AND n.sku=ANY($3::text[]) AND NOT (n.sku=ANY($5::text[]))))`,
      [supplier,feed.scope,feed.entries.map(x=>x.sku),catalogue.map(x=>x.sku),
        changes.filter(x=>x.kind==='duplicate').map(x=>x.sku)]);
    const inserted=await c.query(`INSERT INTO supplier_news (supplier_id,run_id,scope,sku,kind,previous,proposed)
      SELECT $1,$2,$3,x.sku,x.kind,x.previous,x.proposed
      FROM jsonb_to_recordset($4::jsonb) x(sku text,kind text,previous jsonb,proposed jsonb)
      ON CONFLICT DO NOTHING`,[supplier,id,feed.scope,delta]);
    await c.query('UPDATE supplier_news_runs SET changes=$2 WHERE id=$1',[id,inserted.rowCount]);
    await c.query(`INSERT INTO supplier_news_baselines(supplier_id,scope,observed_at,entries) VALUES ($1,$2,$3,$4)
      ON CONFLICT (supplier_id,scope) DO UPDATE SET observed_at=excluded.observed_at,entries=excluded.entries`,
      [supplier,feed.scope,at,JSON.stringify(entries)]);
    return inserted.rowCount;
  });
}
