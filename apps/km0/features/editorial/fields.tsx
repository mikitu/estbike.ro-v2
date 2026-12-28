"use client";

import { pathForRecord } from "../adventure/config";
import { useEffect, useId, useState } from "react";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";
import type { ReferenceOption } from "../../../../packages/api-client/editorial";

export type Schema = {
  type?:string; title?:string; format?:string; enum?:string[]; const?:string; maxLength?:number; maxItems?:number;
  maximum?:number; minimum?:number; items?:Schema; properties?:Record<string,Schema>; required?:string[];
  anyOf?:Schema[]; oneOf?:Schema[];
};
type Obj = Record<string,unknown>;
export const asObject = (value:unknown):Obj => value && typeof value==="object" && !Array.isArray(value) ? value as Obj : {};
const labels:Record<string,string> = {
  fitAttributeId:"Modele compatibile din fișa produsului",catalogueSearch:"Căutare în catalog",titleBreaks:"Titlu desktop · rând nou după cuvântul nr.",closeUp:"Detaliu mărit al imaginii",
  routeActivity:"Activitate verificată pe traseu",
  desktopWidth:"Lățimea imaginii pe desktop (%)",purpose:"Rol și recomandări",attributeIds:"Caracteristici recomandate",categories:"Categorii asociate",allUniverses:"Deschide categoria fără filtru de univers",compact:"Afișare compactă",numbered:"Numerotează rândurile",relief:"Fundal de relief",key:"Cheie criteriu",criteria:"Criterii de comparat",level:"Nivel orientativ",rowHeading:"Titlu primă coloană",exampleImage:"Imagine pentru exemplu",model:"Model asociat",fromCards:"Preia din cardurile de ghid",comparisonTitle:"Titlul comparației",tracks:"Afișează geometriile aprobate",framed:"Contur roșu",banner:"Bandă de verdict",
  composition:"Compoziție",illustration:"Diagramă explicativă",moreTitle:"Titlu detalii pliabile",navigation:"Navigare compactă",discovery:"Modele și categorii",presentation:"Prezentare",
  groups:"Grupe de echipament",entries:"Elemente de pregătit",kitSlot:"Poziție în kit",kit:"Build Your Kit",season:"Sezon",days:"Durată în zile",activity:"Activitate",style:"Stil",value:"Valoare",requirement:"Necesitate",condition:"Condiții de utilizare",quantity:"Cantitate",unit:"Unitate",recommendations:"Produse",article:"Articol de sprijin",fromChecklist:"Preia produsele din checklist",carousel:"Carusel",
  example:"Exemplu local fictiv",profileHeading:"Titlu profil",stagesHeading:"Titlu etape",reviewed:"Produs analizat",assessment:"Stadiul evaluării",attributeId:"Caracteristică din catalog",photoId:"Fotografie din catalog",photos:"Fotografii din catalog",focusY:"Poziție verticală (%)",
  positiveTitle:"Titlul primului panou",negativeTitle:"Titlul celui de-al doilea panou",featuredHeading:"Titlu produs sau categorie",alternativesHeading:"Titlu alternative",actionLabel:"Textul butonului",
  statement:"Observație",explanation:"Explicație",evidence:"Document justificativ",positiveDetails:"Observații favorabile",negativeDetails:"Limite și întrebări",
  title:"Titlu",subtitle:"Subtitlu",summary:"Rezumat",caption:"Legendă",credit:"Credit",description:"Descriere",
  alt:"Text alternativ",image:"Imagine",mediaRef:"Material media",paragraphs:"Paragrafe",sections:"Formatare și liste",
  type:"Tip",reference:"Referință canonică",hero:"Imagine principală",ogMedia:"Imagine pentru distribuire",focal:"Punct focal",
  x:"Poziție orizontală (%)",y:"Poziție verticală (%)",seoTitle:"Titlu SEO",seoDescription:"Descriere SEO",primaryUniverse:"Univers principal",
  universes:"Universuri suplimentare",seasons:"Sezoane",tags:"Etichete",featured:"Recomandat",author:"Semnătură editorială",
  highlights:"Repere în antet",blockId:"Secțiune asociată",relationships:"Relații ale articolului",template:"Șablon",category:"Categorie editorială",
  items:"Elemente",features:"Caracteristici",advantages:"Avantaje",limitations:"Limitări",columns:"Coloane",rows:"Rânduri",cells:"Celule",
  highlighted:"Coloană evidențiată (de la 0)",notes:"Note",quote:"Citat",attribution:"Atribuire",source:"Sursă",cta:"Acțiune",
  question:"Întrebare",answer:"Răspuns",reason:"Motivul recomandării",label:"Etichetă",alignment:"Aliniere",ratio:"Raportul imaginii",
  mediaLayout:"Proporții text / imagine",mediaFit:"Încadrare imagine",
  takeaways:"Idei principale",link:"Legătură",links:"Legături",variant:"Variantă",url:"Adresă HTTPS",context:"Destinație internă",
  icon:"Pictogramă",text:"Text",important:"Prioritar",classification:"Clasificare recomandare",poster:"Imagine de copertă",
  transcript:"Transcriere",warning:"Atenționare",parts:"Fragmente de text",emphasis:"Evidențiere",layout:"Așezare",mediaSide:"Poziția imaginii",fields:"Câmpuri afișate",fallbackReference:"Reper alternativ",sidebar:"Panouri laterale",note:"Notă explicativă",
};
const choices:Record<string,string> = {
  contain:"Imagine integrală",cover:"Decupaj pentru umplere",
  essentials:"Echipamente esențiale",profiles:"Profiluri de utilizare",snowflake:"Fulg de zăpadă",levels:"Niveluri",alimentare:"Alimentare",platforma:"Platformă",suspensieFata:"Suspensie față",suspensieSpate:"Suspensie spate",
  carena:"Carenă",propulsie:"Propulsie",afisaj:"Afișaj",depozitare:"Volum de depozitare",sarcina:"Sarcină maximă",waves:"Valuri",display:"Ecran",
  senila:"Șenilă",profilSenila:"Profil șenilă",schiuri:"Schiuri",putereHp:"Putere declarată (hp)",
  gain:"Urcare cumulată",maximum:"Altitudine maximă",duration:"Durată estimată",difficulty:"Dificultate",icons:"Pictograme în linie",arrows:"Pași cu săgeți",guide:"Carduri de ghid","use-cases":"Opțiuni fotografice",surface:"Suprafața lacului",byCriterion:"Criterii pe rânduri",specFields:"Câmpuri din configurațiile Showroom",observation:"Observații",topic:"Subiect în categorie",vehicleType:"Tip vehicul în showroom",low:"Redus",medium:"Moderat",high:"Ridicat",variable:"Variabil",
  uphill:"Urcare",downhill:"Coborâre",power:"Putere",fuel:"Carburant",wheel:"Roată",cadru:"Cadru",marimeCadru:"Mărime cadru",roti:"Roți",asistenta:"Asistență",tipMotor:"Motor",cilindree:"Cilindree",putere:"Putere",cuplu:"Cuplu",greutate:"Greutate",rezervor:"Rezervor",transmisie:"Transmisie",suspensie:"Suspensie",region:"Regiune",type:"Tip",context:"Recomandat pentru",
  magazine:"Revistă",process:"Pași conectați",overlay:"Text peste fotografie",compact:"Card compact",panorama:"Panoramă sub text",highlight:"Evidențiat",simple:"Simplu",showroom:"Modele din showroom",equipment:"Echipamente",points:"Listă de repere",tips:"Sfaturi",conditional:"Condiționat",
  team:"Echipă",calendar:"Calendar",weather:"Vreme",bag:"Bagaj",scale:"Balanță",tent:"Cort",food:"Masă",bike:"Bicicletă",clock:"Ceas",pin:"Loc",target:"Țintă",size:"Dimensiuni",ruler:"Riglă",coins:"Buget",trees:"Pădure",
  jacket:"Geacă",trousers:"Pantaloni",gloves:"Mănuși",footwear:"Încălțăminte",protection:"Protecții",intercom:"Comunicații",luggage:"Bagaje",backpack:"Rucsac",light:"Lumină",maintenance:"Întreținere",goggles:"Ochelari",winch:"Troliu",heat:"Încălzire",flotation:"Flotabilitate",wetsuit:"Neopren",drybag:"Sac etanș",
  "circuit-v1":"Circuit fictiv · versiunea 1",documented:"Documentat",evaluate:"De evaluat",limitation:"Limitare",article:"Articol",product:"Produs",variant:"Variantă produs",category:"Categorie produse",vehicle:"Model vehicul",
  configuration:"Configurație vehicul",destination:"Destinație",route:"Traseu",experience:"Experiență",event:"Eveniment",
  session:"Sesiune",organiser:"Organizator",media:"Material media","atv-ssv":"ATV & SSV",moto:"MOTO",velo:"VELO",snow:"SNOW",
  marine:"WATER & MARINE",primavara:"Primăvară",vara:"Vară",toamna:"Toamnă",iarna:"Iarnă",
  layers:"Straturi",settings:"Reglaje",mountain:"Munte",shield:"Protecție",engine:"Motor",traction:"Tracțiune",
  suspension:"Suspensie",load:"Sarcină",helmet:"Cască",tools:"Unelte",flag:"Drapel",leaf:"Frunză",compass:"Busolă",
  ghid:"Ghid",review:"Review",povesti:"Povești",destinatii:"Destinații",trasee:"Trasee",
  paragraph:"Paragraf",heading:"Subtitlu",ordered:"Listă ordonată",unordered:"Listă neordonată",bold:"Aldin",italic:"Cursiv",
  conditions:"Condiții pe traseu",events:"Evenimente",activity:"Activitate",distance:"Distanță",version:"Versiune",verification:"Verificare",
  left:"Stânga",right:"Dreapta",grid:"Grilă",strip:"Bandă orizontală",locuri:"Locuri",tractiune:"Tracțiune",
  required:"Necesar",recommended:"Recomandat",optional:"Opțional",club:"Adventure Club",kit:"Build Your Kit",map:"Adventure Map",
  "ride-together":"Ride Together","adventure-365":"Adventure 365",service:"Service & Workshop",universe:"Universul articolului",
};
export const fieldLabel = (key:string) => labels[key] ?? key;
export const optionLabel = (key:string) => choices[key] ?? key;
export function newValue(schema:Schema):unknown {
  if (schema.const !== undefined) return schema.const;
  const union = schema.anyOf ?? schema.oneOf;
  if (union?.length) return newValue(union[0]);
  if (schema.enum) return schema.enum[0];
  if (schema.type==="array") return [];
  if (schema.type==="object") return Object.fromEntries([...new Set([...(schema.required??[]),...(schema.properties?.itemId?["itemId"]:[])])].map(key=>[key,key==="groupId"||key==="itemId"?crypto.randomUUID():newValue(schema.properties?.[key]??{})]));
  if (schema.type==="boolean") return false;
  if (schema.type==="integer" || schema.type==="number") return schema.minimum??0;
  return "";
}

function GeoSummary({entry,demo,assetOrigin}:{entry:{reference:{kind:string;id:string};image?:{mediaRef:string}};demo:boolean;assetOrigin:string}){
  const [record,setRecord]=useState<ReferenceOption>();
  const [media,setMedia]=useState<ReferenceOption>();
  const {kind,id}=entry.reference;
  const photo=entry.image?.mediaRef;
  useEffect(()=>{
    const controller=new AbortController();
    async function read(kind:string,q:string){
      const result=await fetch("/editorial-references?"+new URLSearchParams({kind,q,demo:String(demo)}),{signal:controller.signal});
      if(result.ok)return ((await result.json()).items as ReferenceOption[]).find(i=>i.id===q);
    }
    if(id)void read(kind,id).then(setRecord).catch(()=>{});
    if(photo)void read("media",photo).then(setMedia).catch(()=>{});
    return ()=>controller.abort();
  },[kind,id,photo,demo]);
  return <span className="edkm-geo">
    {/* eslint-disable-next-line @next/next/no-img-element -- Authorised media preview. */}
    {photo&&media?.id===photo&&media.image && <img width="64" height="42" alt="" src={media.image.startsWith("/assets/")?assetOrigin+media.image:media.image}/>}
    {optionLabel(kind)} · {record && record.id===id ? [record.title,record.href?"Publicat":"Indisponibil public",record.detail].filter(Boolean).join(" · "):"Alege reperul"}
  </span>;
}

function Lookup({kind,value,onChange,demo,assetOrigin,excluded}:{excluded?:string[];kind:string;value:unknown;onChange:(value:string)=>void;demo:boolean;assetOrigin:string}) {
  const id = useId();
  const [search,setSearch] = useState("");
  const [offset,setOffset] = useState(0);
  const [open,setOpen] = useState(!value);
  const [selection,setSelection] = useState<ReferenceOption>();
  const [page,setPage] = useState<{items:ReferenceOption[];hasMore:boolean;total:number}>();
  const [status,setStatus] = useState("");
  useEffect(()=>{
    if (!open && (selection?.id===value || !value)) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async ()=>{
      const query = new URLSearchParams({ kind,offset:String(offset),demo:String(demo),q:open?search:String(value??"") });
      try {
        const response = await fetch("/editorial-references?"+query,{signal:ctrl.signal,cache:"no-store"});
        if (!response.ok) throw new Error();
        const result = await response.json() as NonNullable<typeof page>;
        setStatus(result.items.length?"":"Niciun rezultat.");
        if (open) setPage(result);
        else {
          const choice = result.items.find(item=>item.id===value);
          if (choice) setSelection(choice);
        }
      } catch {
        if (!ctrl.signal.aborted) setStatus("Căutarea nu este disponibilă.");
      }
    },220);
    return ()=>{clearTimeout(timer);ctrl.abort();};
  },[kind,search,offset,open,demo,value,selection]);
  return <div className="edkm-lookup">
    {Boolean(value) && <div className="edkm-selected"><strong>{selection?.title ?? String(value)}</strong>
      {selection && kind==="category" && <a href={"/operatiuni/categorii?categoryId="+selection.id} target="_blank" rel="noreferrer">Deschide categoria</a>}
      {selection?.productId && <a href={"/operatiuni/produse/"+selection.productId} target="_blank" rel="noreferrer">Fișa produsului{selection.catalogueOnly?" · doar catalog":""}</a>}
      {selection && (kind==="destination"||kind==="route") && <a href={pathForRecord(kind,selection.id)} target="_blank" rel="noreferrer">Deschide în Adventure Hub</a>}
      {selection && kind==="vehicle" && <a href={"/operatiuni/vehicule/"+selection.id} target="_blank" rel="noreferrer">Fișa în Showroom</a>}
      {selection?.detail && <small>{selection.detail}</small>}
      <button type="button" className="km0-action" onClick={()=>{setOpen(!open);setPage(undefined);}}>Schimbă</button>
    </div>}
    {open && <div className="edkm-results">
      <label htmlFor={id}><Search size={15}/> Caută {optionLabel(kind).toLowerCase()}</label>
      <input id={id} type="search" value={search} onChange={event=>{setPage(undefined);setStatus("Se caută…");setOffset(0);setSearch(event.target.value);}}/>
      <span role="status">{status}</span>
      {page?.items.map(item=><button className="edkm-result" disabled={excluded?.includes(item.id)} type="button" key={item.id} onClick={()=>{
        onChange(item.id);setSelection(item);setOpen(false);setPage(undefined);
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- This uses the authorised asset proxy. */}
        {item.image && <img src={item.image.startsWith("/assets/")?assetOrigin+item.image:item.image} alt="" loading="lazy"/>}
        <span>{item.title}{item.detail && <small>{item.detail}</small>}</span>
      </button>)}
      {page && (offset>0 || page.hasMore) && <div className="edkm-controls">
        <button type="button" className="km0-action" disabled={offset===0} onClick={()=>{setPage(undefined);setOffset(offset-10);}}>Înapoi</button>
        <small>{offset+1}–{offset+page.items.length} / {page.total}</small>
        <button type="button" className="km0-action" disabled={!page.hasMore} onClick={()=>{setPage(undefined);setOffset(offset+10);}}>Mai multe</button>
      </div>}
    </div>}
  </div>;
}

type Props = {excluded?:string[];catalogue?:ReferenceOption;schema:Schema;name:string;value:unknown;onChange:(value:unknown)=>void;optional?:boolean;demo:boolean;
  assetOrigin:string;sections:{id:string;heading:string}[];templateLabels:Record<string,string>};
function FitField({reference,demo,value,onChange}:{reference:Obj;demo:boolean;value:unknown;onChange:(v?:string)=>void}) {
  const [fields,setFields]=useState<ReferenceOption["specifications"]>();
  const {kind,id}=reference;
  useEffect(()=>{
    if(!id||!kind)return;
    const ctrl=new AbortController();
    const params=new URLSearchParams({kind:String(kind),q:String(id),demo:String(demo)});
    void fetch("/editorial-references?"+params,{signal:ctrl.signal})
      .then(r=>r.ok?r.json():undefined)
      .then(data=>setFields(data?.items.find((item:ReferenceOption)=>item.id===id)?.specifications))
      .catch(()=>{});
    return ()=>ctrl.abort();
  },[kind,id,demo]);
  if(!fields?.length&&!value)return null;
  return <label>{fieldLabel("fitAttributeId")}<select value={String(value??"")} onChange={event=>onChange(event.target.value||undefined)}>
    <option value="">Fără atribuire</option>
    {fields?.map(field=><option key={field.attributeId} value={field.attributeId}>{field.label} · {field.value}</option>)}
  </select></label>;
}

function CategoryAttributes({categoryId,demo,value,onChange}:{categoryId:unknown;demo:boolean;value:unknown;onChange:(v:string[])=>void}) {
  const [options,setOptions]=useState<ReferenceOption["categoryAttributes"]>();
  const [query,setQuery]=useState("");
  const [offset,setOffset]=useState(0);
  const selected:string[]=Array.isArray(value)?value:[];
  useEffect(()=>{
    if(!categoryId)return;
    const controller=new AbortController();
    const params=new URLSearchParams({kind:"category",q:String(categoryId),demo:String(demo)});
    fetch("/editorial-references?"+params,{signal:controller.signal,cache:"no-store"})
      .then(r=>r.json()).then(page=>setOptions(page.items[0]?.categoryAttributes??[]))
      .catch(()=>{if(!controller.signal.aborted)setOptions([]);});
    return ()=>controller.abort();
  },[categoryId,demo]);
  if(!categoryId)return <small>Alege întâi categoria.</small>;
  const matches=options?.filter(o=>o.label.toLowerCase().includes(query.toLowerCase()))??[];
  return <fieldset><legend>Caracteristici recomandate</legend>
    {selected.map(id=><button key={id} className="km0-action" type="button" onClick={()=>onChange(selected.filter(x=>x!==id))}>
      {options?.find(o=>o.id===id)?.label??(options?"Indisponibil":"Se încarcă…")} ×</button>)}
    <label>Caută în categorie<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setOffset(0);}}/></label>
    <select aria-label="Adaugă caracteristică" disabled={selected.length>=8} value="" onChange={e=>onChange([...selected,e.target.value])}>
      <option disabled value="">{matches.length?"Alege…":"Fără rezultate"}</option>
      {matches.slice(offset,offset+12).map(o=><option key={o.id} value={o.id} disabled={selected.includes(o.id)}>{o.label}</option>)}
    </select>
    {offset>0&&<button type="button" className="km0-action" onClick={()=>setOffset(offset-12)}>Înapoi</button>}
    {matches.length>offset+12&&<button type="button" className="km0-action" onClick={()=>setOffset(offset+12)}>Mai multe</button>}
  </fieldset>;
}

export function Field({schema,name,value,onChange,optional,...ctx}:Props) {
  const id = useId();
  const label = name==='entries'&&schema.items?.properties?.reference?'Repere geografice':fieldLabel(name);
  const union = schema.anyOf ?? schema.oneOf;
  if (schema.const !== undefined) return null;
  if (union?.length) {
    const current = Math.max(0,union.findIndex(option=>{
      const type = option.properties?.type;
      return type?.const === asObject(value).type || type?.enum?.includes(String(asObject(value).type));
    }));
    return <fieldset className="edkm-nested"><legend>{label}</legend>
      <label>Tip element<select value={current} onChange={event=>onChange(newValue(union[Number(event.target.value)]))}>
        {union.map((option,index)=><option key={index} value={index}>{optionLabel(option.properties?.type?.const??option.properties?.type?.enum?.[0]??String(index+1))}</option>)}
      </select></label>
      <Field {...ctx} name={name} schema={union[current]} value={value} onChange={onChange}/>
    </fieldset>;
  }
  if (name==="attributeId" || name==="photoId") {
    const entries = name==="attributeId"
      ? ctx.catalogue?.specifications?.map(s=>[s.attributeId,s.label+" · "+s.value])
      : ctx.catalogue?.photos?.map(s=>[s.photoId,s.alt]);
    return <label>{label}<select value={String(value??"")} onChange={event=>onChange(event.target.value||undefined)}>
      <option value="">{entries?.length?"Alege…":"Selectează produsul în blocul Specificații din catalog"}</option>
      {entries?.map(([key,text])=><option key={key} value={key}>{text}</option>)}
    </select></label>;
  }
  if (name==="mediaRef") return <Lookup kind="media" value={value} onChange={onChange} demo={ctx.demo} assetOrigin={ctx.assetOrigin}/>;
  if (name==="blockId") return <label>{label}<select value={String(value??"")} onChange={event=>onChange(event.target.value||undefined)}>
    <option value="">Fără ancoră</option>{ctx.sections.map(section=><option key={section.id} value={section.id}>{section.heading}</option>)}
  </select></label>;
  if (schema.type==="object") {
    const obj = asObject(value);
    const kind = schema.properties?.kind;
    const set = (key:string,next:unknown)=>onChange({...obj,[key]:next,...(key==="category"&&obj.attributeIds?{attributeIds:undefined}:{}),...(key==="reference"&&obj.fitAttributeId?{fitAttributeId:undefined}:{}),...(key==="reference"&&obj.routeActivity?{routeActivity:undefined}:{})});
    if (optional && value===undefined) return <button type="button" className="km0-action" onClick={()=>onChange(newValue(schema))}>Adaugă {label.toLowerCase()}</button>;
    return <fieldset className="edkm-nested">
      <legend>{label}</legend>
      {kind && schema.properties?.id ? <>
        {kind.enum?.length && kind.enum.length>1 ? <label>Tip entitate<select value={String(obj.kind??"")} onChange={event=>onChange({kind:event.target.value,id:""})}>
          {kind.enum.map(option=><option key={option} value={option}>{optionLabel(option)}</option>)}
        </select></label> : null}
        <Lookup key={String(obj.kind??kind.const)} excluded={ctx.excluded} kind={String(obj.kind??kind.const??kind.enum?.[0])} value={obj.id} onChange={next=>set("id",next)} demo={ctx.demo} assetOrigin={ctx.assetOrigin}/>
      </>:Object.entries(schema.properties??{}).filter(([key])=>key!=="itemId"&&key!=="groupId"&&(key!=="routeActivity"||asObject(obj.reference).kind==="route")).map(([key,child])=>
        key==="fitAttributeId"?<FitField key={String(asObject(obj.reference).id)} reference={asObject(obj.reference)} demo={ctx.demo} value={obj.fitAttributeId} onChange={next=>set(key,next)}/>:
        key==="attributeIds"?<CategoryAttributes key={String(asObject(obj.category).id)} categoryId={asObject(obj.category).id} demo={ctx.demo} value={obj.attributeIds} onChange={next=>set(key,next)}/>:
        <Field key={key} {...ctx} name={key} schema={child} value={obj[key]} onChange={next=>set(key,next)} optional={!schema.required?.includes(key)}/>)}
      {optional && <button type="button" className="km0-action" onClick={()=>onChange(undefined)}>Elimină {label.toLowerCase()}</button>}
    </fieldset>;
  }
  if (schema.type==="array" && schema.items) {
    const items = Array.isArray(value)?value:[];
    const spec = schema.items;
    function move(from:number,to:number) {
      const copy = [...items];
      if(!Number.isInteger(from)||from<0||from>=items.length)return;
      copy.splice(to,0,...copy.splice(from,1));
      onChange(copy);
    }
    return <fieldset className="edkm-nested"><legend>{label}</legend>
      {items.map((item,index)=>{
        const stable=item?.itemId??item?.groupId;
        const field=<Field {...ctx} excluded={name==="entries"?items.filter((_,i)=>i!==index).map(v=>v.reference?.id):ctx.excluded} name={String(index+1)} schema={spec} value={item} onChange={next=>onChange(items.map((old,i)=>i===index?next:old))}/>;
        return <div className="edkm-array-item" key={stable??index}>
        {stable?<details onDragOver={e=>e.preventDefault()} onDrop={e=>{
          e.preventDefault();e.stopPropagation();
          const [scope,from]=e.dataTransfer.getData("text/plain").split("|");
          if(scope===id)move(Number(from),index);
        }}><summary draggable onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData("text/plain",id+"|"+index);}}>
          ⠿ {index+1}. {item.title||label}
          {item.reference && name==="entries" && <GeoSummary entry={item} demo={ctx.demo} assetOrigin={ctx.assetOrigin}/>}
        </summary>{field}</details>:field}
        <div className="edkm-controls">
          <button type="button" className="km0-action" aria-label={"Mută elementul "+(index+1)+" în sus"} disabled={!index} onClick={()=>move(index,index-1)}><ArrowUp size={16}/></button>
          <button type="button" className="km0-action" aria-label={"Mută elementul "+(index+1)+" în jos"} disabled={index===items.length-1} onClick={()=>move(index,index+1)}><ArrowDown size={16}/></button>
          <button type="button" className="km0-action" aria-label={"Elimină elementul "+(index+1)} onClick={()=>onChange(items.filter((_,i)=>i!==index))}><X size={16}/></button>
        </div>
      </div>;})}
      <button className="km0-action" type="button" disabled={items.length>=(schema.maxItems??80)} onClick={()=>onChange([...items,newValue(spec)])}>Adaugă element</button>
    </fieldset>;
  }
  if (schema.enum) return <label htmlFor={id}>{label}<select id={id} value={String(value??"")} onChange={event=>onChange(event.target.value||undefined)}>
    {optional && <option value="">Alege…</option>}
    {schema.enum.map(option=><option value={option} key={option}>{ctx.templateLabels[option]??optionLabel(option)}</option>)}
  </select></label>;
  if (schema.type==="boolean") return <label className="edkm-check"><input type="checkbox" checked={Boolean(value)} onChange={event=>onChange(event.target.checked)}/>{label}</label>;
  if (schema.type==="integer"||schema.type==="number") return <label htmlFor={id}>{label}
    <input id={id} type="number" min={schema.minimum} max={schema.maximum} value={String(value??"")} onChange={event=>onChange(event.target.value===""?undefined:Number(event.target.value))}/>
  </label>;
  if (schema.maxLength && schema.maxLength>500) return <label htmlFor={id}>{label}<textarea id={id} rows={4} value={String(value??"")}
    maxLength={schema.maxLength} onChange={event=>onChange(event.target.value||(optional?undefined:""))}/></label>;
  return <label htmlFor={id}>{label}<input id={id} type={schema.format==="uri"?"url":"text"} value={String(value??"")}
    maxLength={schema.maxLength} onChange={event=>onChange(event.target.value||(optional?undefined:""))}/></label>;
}
