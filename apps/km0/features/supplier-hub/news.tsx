import Link from "next/link";
import { CheckCheck, ClipboardList, Clock3, FileWarning, RadioTower, Store } from "lucide-react";
import { redirect } from "next/navigation";
import type { operations } from "../../../../packages/contracts/api";
import { FilterToolbar } from "../../components/filter-toolbar";
import { Pagination } from "../../components/management";
import { QueueMetrics, QueueRegistry, WorkQueue } from "../../components/work-queue";
import { SearchInput } from "../../components/search-input";
import { searchParams, type RegisterQuery } from "../../components/register";
import { filterHref } from "../../lib/pagination";
import { requireSession } from "../../lib/session";
import type { Km0Api } from "../../lib/staff-api";
import "./news.css";

const path="/operatiuni/noutati-furnizori";
const kinds={model:"Model posibil nou",product:"Produs neasociat",variant:"Variantă nouă",changed:"Date modificate",duplicate:"Identitate de verificat",missing:"Absent din export"};
const states={pending:"De analizat",approved:"Aprobate",rejected:"Respinse",history:"Versiuni anterioare"};
const fields={name:"Denumire",model:"Cod de grupare",gtin:"GTIN",stock:"Stoc furnizor",price:"Preț din sursă",photo:"Fotografii",specs:"Specificații"};
type Page=operations["supplierNews"]["responses"][200]["content"]["application/json"];
const date=(v:string|null)=>v?new Date(v).toLocaleString("ro-RO",{timeZone:"Europe/Bucharest",dateStyle:"short",timeStyle:"short"}):"—";
const number=(n:number)=>n.toLocaleString("ro-RO");

async function decide(id:string,back:string,form:FormData){
  "use server";
  const {api}=await requireSession();
  const decision=form.get("decision");
  if(!form.has("confirm") || (decision!=="approved"&&decision!=="rejected")) return;
  let result="ok";
  try{await api.post("/v1/staff/supplier-news/{id}/decision",{params:{id},body:{decision}});}
  catch{result="error";}
  redirect(back+(back.includes("?")?"&":"?")+"result="+result);
}

function Detail({row,canDecide,back}:{row:Page["items"][number];canDecide:boolean;back:string}){
  const a=row.previous,b=row.proposed;
  return <details className="sn-detail">
    <summary>Vezi detalii</summary>
    <div className="sn-review">
      <p>{date(row.recorded)} · {b?.type==="bike"||a?.type==="bike"?"Showroom VELO":"Catalog produse"}</p>
      <dl>{(Object.keys(fields) as (keyof typeof fields)[]).map(key=>{
        const from=a?.[key],to=b?.[key];
        if(!from&&!to)return null;
        const media=key==="photo"||key==="specs";
        return <div key={key}><dt>{fields[key]}</dt><dd>{media?
          (!to?"Lipsesc":!from?"Disponibile":from===to?"Fără modificări":"Modificate"):
          <>{from&&from!==to&&<del>{from}</del>} {to||"—"}</>}</dd></div>;
      })}</dl>
      {row.kind==="duplicate"&&<p>Verifică SKU și GTIN la furnizor. Aprobarea este blocată până la clarificare.</p>}
      {row.kind==="missing"&&<p>Absența din export nu confirmă retragerea produsului.</p>}
      {row.decided&&<p>{row.state==="approved"?"Aprobată":"Respinsă"} la {date(row.decided)}</p>}
      {canDecide&&row.state==="pending"&&<form action={decide.bind(null,row.id,back)}>
        <label><input type="checkbox" name="confirm" required/> Am verificat propunerea pentru {row.sku}.</label>
        <div><button name="decision" value="rejected" className="km0-action">Respinge</button>
        {row.kind!=="duplicate"&&<button name="decision" value="approved" className="km0-action sn-approve">Aprobă propunerea</button>}</div>
      </form>}
    </div>
  </details>;
}

export async function SupplierNews({api,query}:{api:Km0Api;query:RegisterQuery}){
  const state=query.state&&Object.hasOwn(states,query.state)?query.state:"pending";
  const kind=query.kind&&Object.hasOwn(kinds,query.kind)?query.kind:undefined;
  const supplier=query.supplier&&/^[a-z0-9-]{1,100}$/.test(query.supplier)?query.supplier:undefined;
  const {limit,offset,q}=searchParams(query);
  const period=query.period==="initial"||query.period==="daily"?query.period:undefined;
  const selection={state,kind,supplier,q,period};
  const page=await api.get("/v1/staff/supplier-news",{query:{...selection,limit,offset}});
  const back=path+"?"+new URLSearchParams(Object.entries({...selection,offset:String(offset),limit:String(limit)}).filter((pair):pair is [string,string]=>!!pair[1]));
  const sources=page.sources;
  const fresh=sources.filter(s=>!s.stale&&!s.issue&&s.status!=="error");
  return <WorkQueue title="Noutăți furnizori" icon={RadioTower}
    description="Zilnic la 08:00, ora României. Aprobarea este obligatorie și nu publică automat în magazin."
    actions={<Link className="queue-action" href="/operatiuni/furnizori"><Store size={16}/> Furnizori</Link>}>
    <QueueMetrics label="Situația tuturor furnizorilor" items={[
      {label:"Furnizori",value:sources.length,icon:Store,tone:"blue"},
      {label:"Fluxuri integrale",value:fresh.filter(s=>s.status==="complete").length,icon:CheckCheck,tone:"green"},
      {label:"Surse parțiale",value:fresh.filter(s=>s.status==="partial").length,icon:Clock3,tone:"purple"},
      {label:"Necesită verificare",value:sources.length-fresh.length,icon:FileWarning,tone:"red"},
      {label:"De analizat",value:number(sources.reduce((n,s)=>n+s.pending,0)),icon:ClipboardList,tone:"orange",href:path},
    ]}/>
    <details className="table-card sn-sources" open={fresh.length!==sources.length}>
      <summary>Ultimele verificări · ora României</summary>
      {sources.map(s=><Link href={filterHref(path,[["supplier",s.code]])} key={s.code}>
        <strong>{s.name}</strong><span data-warn={s.stale||!!s.issue||s.status==="error"}>{s.issue||(!s.checked?"Neverificat":s.stale?"Export vechi":s.status==="partial"?"Parțial":"Complet")}<small>{s.scope}</small></span>
        <span>Verificat {date(s.checked)}<small>Export {date(s.observed)}</small></span>
        <span>{number(s.lines)} rânduri · {number(s.changes)} propuneri noi<small>{number(s.pending)} de analizat</small></span>
      </Link>)}
    </details>
    {query.result&&<p className="notice" role="status">{query.result==="ok"?"Decizia a fost înregistrată.":"Decizia nu a fost salvată. Verifică permisiunile și versiunea curentă."}</p>}
    <QueueRegistry title="Propuneri" total={page.total} quick={Object.entries(states).map(([key,label])=>
      <Link key={key} aria-current={state===key?"page":undefined} href={filterHref(path,Object.entries({...selection,state:key}))}>{label}</Link>)}>
      <FilterToolbar automatic path={path} resetHref={path} key={JSON.stringify([supplier,kind,state,period,q])} label="Filtre propuneri" className="queue-filter sn-filters">
        <input type="hidden" name="state" value={state}/><input type="hidden" name="limit" value={limit}/>
        <div>Caută<SearchInput name="q" defaultValue={q} maxLength={120} label="SKU sau denumire" placeholder="SKU sau denumire"/></div>
        <label>Comparație<select name="period" defaultValue={period??""}><option value="">Toate verificările</option><option value="daily">După prima verificare</option><option value="initial">Inventar inițial</option></select></label>
        <label>Furnizor<select name="supplier" defaultValue={supplier??""}><option value="">Toți furnizorii</option>{sources.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select></label>
        <label>Modificare<select name="kind" defaultValue={kind??""}><option value="">Toate tipurile</option>{Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      </FilterToolbar>
      {!page.canDecide&&<p className="sn-info">Doar proprietarul poate lua decizii.</p>}
      {!page.items.length&&<p className="sn-info">Nu sunt propuneri pentru selecția curentă.</p>}
      {page.items.map(row=><article className="sn-row" key={row.id}>
        <div><strong>{row.proposed?.name??row.previous?.name}</strong><small>{row.supplier} · SKU {row.sku} · {row.initial?"Inventar inițial":date(row.recorded)}</small></div>
        <span data-kind={row.kind}>{kinds[row.kind]}</span>
        <Detail row={row} back={back} canDecide={page.canDecide&&state==="pending"}/>
      </article>)}
      {page.total>0&&<Pagination base={path} state={selection} page={{...page,hasMore:page.offset+limit<page.total}} resize/>}
    </QueueRegistry>
  </WorkQueue>;
}
