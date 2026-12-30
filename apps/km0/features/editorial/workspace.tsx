import { demoChoices, demoValue } from "../../lib/data-scope";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { BookOpen, ChevronRight } from "lucide-react";
import { ActionLink, IconAction } from "../../components/actions";
import { Feedback, PageHeader } from "../../components/management";
import { Register, Identity, Badge, editorialStates } from "../adventure/register";
import { MutationForm } from "../../components/mutation-form";
import { SearchInput } from "../../components/search-input";
import type { requireSession } from "../../lib/session";
import { publicationLabels, universeLabels } from "../adventure/config";
import { newArticle } from "./actions";
import { EditorialEditor } from "./editor";
import "./studio.css";

type Props = Awaited<ReturnType<typeof requireSession>> & {path:string;id?:string;query:Record<string,string|undefined>};
const assetOrigin = process.env.KM0_EDITORIAL_WEB_ORIGIN ?? process.env.ESTBIKE_SITE_BASE_URL ?? (process.env.NODE_ENV==="development"?"http://127.0.0.1:3002":"https://web-1ntd.vercel.app");
const select = (name:string,label:string,options:Record<string,string>,value?:string,required=false)=>
  <label>{label}<select name={name} aria-label={label} defaultValue={value??""} required={required}>
    <option value="">{required?"Alege…":"Toate"}</option>{Object.entries(options).map(([id,text])=><option key={id} value={id}>{text}</option>)}
  </select></label>;

export async function EditorialWorkspace({api,principal,path,id,query}:Props) {
  const canManage = principal.permissions.includes("adventure.manage");
  const canPublish = principal.permissions.includes("adventure.publish");
  const contract = await api.get("/v1/staff/adventure/editorial/contract",{});
  const templates = Object.fromEntries(contract.templates.map(template=>[template.id,template.label]));
  if (id==="nou") return <div className="edkm-workspace">
    <PageHeader title="Creează articol" description="Alege structura de pornire." icon={<BookOpen/>} actions={<ActionLink href={path}>Înapoi la registru</ActionLink>}/>
    {canManage ? <MutationForm action={newArticle} title="Creează ciorna" cancelHref={path} heading={false}>
      <div className="edkm-form">
        <label>Titlu<input name="title" required maxLength={240}/></label>
        <label>Slug (opțional)<input name="slug" maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*"/></label>
        {select("template","Șablon",templates,undefined,true)}
        {select("primaryUniverse","Univers principal",universeLabels,undefined,true)}
      </div>
    </MutationForm> : <Feedback title="Acces restricționat">Ai nevoie de permisiunea de editare editorială.</Feedback>}
  </div>;
  if (id) {
    const item = await api.get("/v1/staff/adventure/editorial/articles/{id}",{params:{id}});
    return <div className="edkm-workspace">
      <PageHeader title="Studio editorial" description="Adventure Hub · Articole & Ghiduri" icon={<BookOpen/>}
        actions={<ActionLink href={path}>Înapoi la registru</ActionLink>}/>
      <EditorialEditor key={item.version} item={item} registry={contract} canManage={canManage} canPublish={canPublish} assetOrigin={assetOrigin}/>
    </div>;
  }

  const limit = [10,25,50,100].includes(Number(query.limit))?Number(query.limit):25;
  const offset = Math.max(0,Math.min(2147483647,Number.parseInt(query.offset??"0",10)||0));
  const universe = Object.keys(universeLabels).find(key=>key===query.universe) as keyof typeof universeLabels|undefined;
  const publication = Object.keys(publicationLabels).find(key=>key===query.publication) as keyof typeof publicationLabels|undefined;
  const template = contract.templates.find(option=>option.id===query.template)?.id;
  const season = (["primavara","vara","toamna","iarna"] as const).find(key=>key===query.season);
  const boolean = (value:string|undefined):"true"|"false"|undefined => value==="true"||value==="false"?value:undefined;
  const filters = {
    limit,offset,universe,publication,template,season,featured:boolean(query.featured),demo:demoValue(query.demo),
    q:query.q?.trim().slice(0,200)||undefined,author:query.author?.trim().slice(0,200)||undefined,
  };
  const result = await api.get("/v1/staff/adventure/editorial/registry",{query:filters});
  const date = (value:string|null)=>value?new Date(value).toLocaleDateString("ro-RO",{timeZone:"Europe/Bucharest"}):"—";
  return <Register section="adventure-articole" path={path} page={result} query={query} choices={editorialStates}
    count={value=>api.get("/v1/staff/adventure/editorial/registry",{query:{...filters,publication:value,limit:1,offset:0}})}
    actions={canManage && <ActionLink href={path+"/nou"} primary>Creează articol</ActionLink>}
    filters={<>
      <div>Articol<SearchInput name="q" label="Caută articole" defaultValue={query.q} placeholder="Titlu sau cuvânt-cheie"/></div>
      {select("universe","Univers",universeLabels,universe)}
      {select("template","Șablon",templates,template)}
      {select("publication","Stare",publicationLabels,publication)}
      {select("season","Sezon",{primavara:"Primăvară",vara:"Vară",toamna:"Toamnă",iarna:"Iarnă"},season)}
      {select("featured","Recomandat",{true:"Da",false:"Nu"},query.featured)}
      {select("demo","Tipul datelor",demoChoices,demoValue(query.demo))}
      <div>Autor<SearchInput name="author" label="Autor" defaultValue={query.author} placeholder="Semnătură editorială"/></div>
    </>}
    columns={["Articol","Univers","Autor","Publicare","Recomandat","Actualizat","Publicat la","Acțiuni"]}
    emptyHint="Schimbă filtrele sau creează un articol."
    rows={result.items.map(item=>({key:item.id,cells:[
      <Identity key="title" name={item.title} detail={<>{templates[item.template]}{item.isDemo && " · Demo"}</>}
        media={<DashboardThumbnail src={item.hero?.href.startsWith("/assets/")?assetOrigin+item.hero.href:item.hero?.href}/>}/>,
      universeLabels[item.primaryUniverse],item.author??"—",
      <span key="publication"><Badge value={item.publication}>{publicationLabels[item.publication]}</Badge>
        {item.workingState&&<small>În lucru · {publicationLabels[item.workingState]}</small>}</span>,
      item.featured?<Badge key="featured" value="featured">Da</Badge>:"—",date(item.updatedAt),date(item.publishedAt),
      <IconAction key="open" href={path+"/"+item.id} label={"Deschide "+item.title}><ChevronRight size={17}/></IconAction>,
    ]}))}/>;
}
