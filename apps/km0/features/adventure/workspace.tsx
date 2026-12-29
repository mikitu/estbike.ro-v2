import { ExperienceStudio } from "./experience-studio";
import { Suspense } from "react";
import { DashboardLoading } from "../../components/dashboard";
import { AdventureDashboard } from "./dashboard";
import { DailyTipsWorkspace } from "../daily-tips/workspace";
import { EditorialWorkspace } from "../editorial/workspace";
import { CalendarDays, ChevronRight, Compass, Image as ImageIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { operations } from "../../../../packages/contracts/api";
import { ApiError } from "../../../../packages/api-client";
import { ActionLink, IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable, Feedback, PageHeader, Pagination, SectionHeader, ValueList } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field, SelectField, TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import type { requireSession } from "../../lib/session";
import { mutate } from "./actions";
import { type AdventureSection,publicationLabels,records,sections,statusLabels,universeLabels,pathForRecord } from "./config";
import { DestinationEditor } from "./destination-editor";
import { adventureAsset, GuideFields, Options, OrganiserEditor, RecordEditor, RomanianDate, SessionEditor } from "./forms";

type Props = Awaited<ReturnType<typeof requireSession>> & { section:AdventureSection;path:string;id?:string;query:Record<string,string|undefined> };
type Params<K extends keyof operations> = operations[K] extends {parameters:{query?:infer Q}} ? NonNullable<Q> : never;
type Query = Props["query"];
const pageQuery = (query:Query) => ({
  limit:[10,25,50,100].includes(Number(query.limit))?Number(query.limit):25,
  offset:Math.max(0,Math.min(2147483647,Number.parseInt(query.offset??"0",10)||0)),
});
const universe = (query:Query) => query.universe && query.universe in universeLabels ? query.universe as keyof typeof universeLabels : undefined;
const publication = (query:Query) => query.publication && query.publication in publicationLabels ? query.publication as keyof typeof publicationLabels : undefined;
const word = (value:string|undefined) => value?.trim().slice(0,200)||undefined;
const filterSelect = (name:string,label:string,values:Record<string,string>,value?:string) =>
  <label>{label}<select name={name} defaultValue={value??""}><option value="">Toate</option>
    {Object.entries(values).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label>;
const universeFilter = (query:Query) => filterSelect("universe","Univers",universeLabels,query.universe);
const open = (path:string,label:string) => <IconAction href={path} label={label}><ChevronRight size={16}/></IconAction>;
const state = (value:string|null) => value ? (statusLabels as Record<string,string>)[value]??value : "—";
const isDestinationNotification = (consent?:string|null) => consent?.startsWith("adventure-destination-notification-");

function Registry({path,query,page,columns,rows,emptyHint}:{
  path:string;query:Query;page:{limit:number;offset:number;hasMore:boolean;total:number;items:readonly unknown[]};
  columns:string[]; rows:{key:string;cells:ReactNode[]}[]; emptyHint?:string;
}) {
  return <div className="table-card adventure-registry">
    <DataTable columns={columns} rows={rows} emptyTitle="Nicio înregistrare" emptyHint={emptyHint}/>
    <Pagination base={path} state={query} page={page} resize/>
  </div>;
}

export async function AdventureWorkspace(props:Props) {
  if (props.section === "adventure-articole") return EditorialWorkspace(props);
  if (props.section === "adventure-sfaturi") return DailyTipsWorkspace(props);
  const { api,principal,path,id,query,section } = props;
  const canManage=principal.permissions.includes("adventure.manage");
  const canPublish=principal.permissions.includes("adventure.publish");
  const kind=records[section as keyof typeof records];
  let body:ReactNode;
  let actions:ReactNode;
  if (kind) {
    if (id) {
      const record=id==="nou"?undefined:await api.get("/v1/staff/adventure/records/{id}",{params:{id}});
      if (record && record.kind!==kind) return <Feedback title="Fișa nu aparține acestui registru"><ActionLink href={pathForRecord(record.kind,record.id)}>Deschide fișa</ActionLink></Feedback>;
      const organisers=record&&kind==="experience"?await api.get("/v1/staff/adventure/organisers",{query:{limit:100}}):undefined;
      if(kind==="experience") return <ExperienceStudio api={api} record={record} organisers={organisers?.items??[]} path={path}
        query={query} canManage={canManage} canPublish={canPublish} enquiries={principal.permissions.includes("adventure.enquiries")}/>;
      body=kind==="destination"?<DestinationEditor record={record} path={path} tab={query.tab??"general"} viewport={query.viewport}
        canManage={canManage} canPublish={canPublish} canReadEnquiries={principal.permissions.includes("adventure.enquiries")}/>:
        <RecordEditor record={record} kind={kind} path={path} tab={query.tab??"general"} canManage={canManage} canPublish={canPublish}
          organisers={organisers?.items??[]}/>;
      actions=<ActionLink href={path}>Înapoi la registru</ActionLink>;
    } else {
      const filters:Params<"listAdventureRecords">={...pageQuery(query),q:word(query.q),universe:universe(query),publication:publication(query),
        sort:query.sort==="title"?"title":query.sort==="featured"?"featured":"updated"};
      const page=await api.get("/v1/staff/adventure/content/{kind}",{params:{kind},query:filters});
      const columns=kind==="destination"?["Destinație","Regiune","Universuri","Trasee","Experiențe"]:
        kind==="route"?["Traseu","Universuri","Activitate","Distanță","Dificultate","Acces","Verificare"]:
          ["Experiență","Universuri","Tip","Organizator","Stare operațională","Următoarea sesiune","Tarifare","Participare"];
      body=<><FilterToolbar path={path} label="Filtre Adventure Hub" automatic resetHref={path} className="adventure-filters">
        <SearchInput name="q" label="Caută în registru" defaultValue={query.q} placeholder="Caută după denumire"/>
        {universeFilter(query)}{filterSelect("publication","Publicare",publicationLabels,query.publication)}
        {filterSelect("sort","Sortare",{updated:"Ultima modificare",title:"Denumire",featured:"Recomandate"},query.sort??"updated")}
      </FilterToolbar><Registry path={path} query={query} page={page} columns={[...columns,"Publicare","Actualizat","Acțiuni"]}
        emptyHint="Nu există rezultate pentru filtrele selectate. Poți modifica filtrele sau adăuga o fișă."
        rows={page.items.map(item=>{
          const universes=item.universes.map(id=>universeLabels[id]).join(", ");
          const d=item.details;
          const values=kind==="destination"?[String(d.region??"—"),universes,item.routeCount,item.experienceCount]:
            kind==="route"?[universes,String(d.activity??"—"),typeof d.distanceMeters==="number"?d.distanceMeters/1000+" km":"—",
              String(d.difficulty??"—"),state(item.access),state(item.verification)]:
              [universes,String(d.type??"—"),item.organiser??"—",state(typeof d.operationalStatus==="string"?d.operationalStatus:null),RomanianDate(item.nextSession),
                state(typeof d.pricing==="string"?d.pricing:null),state(typeof d.mode==="string"?d.mode:null)];
          return {key:item.id,cells:[<span key="title" className="adventure-record-title">{item.hero?
            <span className="adventure-thumbnail" role={item.hero.alt?"img":undefined} aria-label={item.hero.alt??undefined}
              style={{backgroundImage:`url(${JSON.stringify(adventureAsset(item.hero.reference,item.hero.id))})`}}/>:
            <span className="adventure-thumbnail" aria-hidden="true"><ImageIcon size={18}/></span>}
            {item.title}</span>,...values,publicationLabels[item.publication],RomanianDate(item.updatedAt),open(path+"/"+item.id,"Deschide "+item.title)]};
        })}/></>;
      actions=canManage&&<ActionLink primary href={path+"/nou"}>Adaugă fișă</ActionLink>;
    }
  } else if (section==="adventure-calendar") {
    body=await Calendar(props,canManage);
    actions=id?<ActionLink href={path}>Înapoi la calendar</ActionLink>:canManage&&<ActionLink primary href={path+"/nou"}>Adaugă sesiune</ActionLink>;
  } else if (section==="adventure-organizatori") {
    if (id) {
      const record=id==="nou"?undefined:await api.get("/v1/staff/adventure/organisers/{id}",{params:{id}});
      body=<OrganiserEditor record={record} path={path} canManage={canManage} canPublish={canPublish}/>;
      actions=<ActionLink href={path}>Înapoi la registru</ActionLink>;
    } else {
      const page=await api.get("/v1/staff/adventure/organisers",{query:pageQuery(query)});
      body=<Registry path={path} query={query} page={page} columns={["Organizator","Tip","Verificare","Relație","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[item.name,({estbike:"EST BIKE",guide:"Ghid",club:"Club",provider:"Furnizor"} as Record<string,string>)[item.kind],
          item.verified?"Verificat":"În evaluare",state(item.relationship),open(path+"/"+item.id,"Deschide "+item.name)]}))}/>;
      actions=canManage&&<ActionLink primary href={path+"/nou"}>Adaugă organizator</ActionLink>;
    }
  } else if (section==="adventure-solicitari") {
    body=await Enquiries(props);
    actions=id&&<ActionLink href={query.destinationId?`${path}?destinationId=${encodeURIComponent(query.destinationId)}`:path}>Înapoi la solicitări</ActionLink>;
  } else if (section==="adventure-verificare") {
    const queues={attention:"Necesită atenție",verification:"Trasee de verificat",expiry:"Dovezi care expiră",incomplete:"Experiențe cu date lipsă"};
    const queue=Object.keys(queues).find(key=>key===query.queue) as keyof typeof queues|undefined;
    const entity=["destination","route","experience"].find(value=>query.kind===value) as Params<"listAdventureReview">["kind"];
    const page=await api.get("/v1/staff/adventure/review",{query:{...pageQuery(query),universe:universe(query),publication:publication(query),q:word(query.q),issue:word(query.issue),kind:entity,queue}});
    body=<><FilterToolbar path={path} label="Filtre de verificare" automatic resetHref={path} className="adventure-filters">
      <SearchInput name="q" label="Denumire" defaultValue={query.q} placeholder="Caută după denumire"/>
      {universeFilter(query)}{filterSelect("queue","Grup",queues,queue)}{filterSelect("kind","Tip",{destination:"Destinație",route:"Traseu",experience:"Experiență"},query.kind)}
      {filterSelect("publication","Stare editorială",publicationLabels,query.publication)}
      <SearchInput name="issue" label="Problemă" defaultValue={query.issue} placeholder="Caută o problemă"/>
    </FilterToolbar><Registry path={path} query={query} page={page} columns={["Fișă","Stare","Acțiuni necesare","Deschide"]}
      rows={page.items.map(item=>({key:item.id,cells:[item.title,publicationLabels[item.publication],
        item.issues.length?<ul>{item.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>:"Pregătit pentru evaluarea editorială",
        open(pathForRecord(item.kind,item.id)+"?tab=publicare","Verifică "+item.title)]}))}/></>;
  } else {
    if (query.tab==="descoperire") {
      body=await DiscoverySettings(props,canPublish);
      actions=<ActionLink href={path}>Înapoi la Adventure Hub</ActionLink>;
    } else {
      return <Suspense key={universe(query)} fallback={<DashboardLoading/>}>
        <AdventureDashboard api={api} path={path} selected={universe(query)}
          filter={<FilterToolbar path={path} label="Univers pentru indicatori" automatic>{universeFilter(query)}</FilterToolbar>}/>
      </Suspense>;
    }
  }
  return <div className="adventure-stack">
    <PageHeader title={sections[section]} description="" icon={section==="adventure-calendar"?<CalendarDays/>:<Compass/>} actions={actions}/>
    {body}
  </div>;
}

async function DiscoverySettings({api,path,query}:Props, canPublish:boolean) {
  const selected=universe(query)??"velo";
  let configuration: operations["getAdventureDiscoveryConfiguration"]["responses"][200]["content"]["application/json"]|undefined;
  try {
    configuration=await api.get("/v1/staff/adventure/discovery/{universe}",{params:{universe:selected}});
  } catch (error) {
    if (!(error instanceof ApiError) || error.status!==404) throw error;
  }
  const filters=<FilterToolbar path={path} label="Universul paginii" automatic resetHref={path+"?tab=descoperire"}>
    <input type="hidden" name="tab" value="descoperire"/>
    <SelectField name="universe" label="Univers" options={Object.keys(universeLabels) as (keyof typeof universeLabels)[]}
      value={selected} labels={universeLabels}/>
  </FilterToolbar>;
  if (!configuration) return <>{filters}<Feedback title="Pagină neconfigurată">Acest univers nu are încă o compoziție de descoperire.</Feedback></>;
  const experience=configuration.featuredExperience;
  return <>{filters}<SectionHeader title="Experiență recomandată și ghiduri"/>
    {canPublish?<MutationForm action={mutate.bind(null,"discovery",path,undefined)} title="Salvează recomandările" heading={false}>
      <input type="hidden" name="universe" value={configuration.universe}/>
      <input type="hidden" name="revision" value={configuration.revision}/>
      <div className="adventure-fields">
        <CataloguePicker kind="adventureDiscoveryExperience" name="featuredExperienceId" label="Experiență recomandată" combobox required={false}
          scope={selected} selected={experience?{id:experience.id,label:experience.title}:undefined}/>
        <Field name="featuredFrom" label="Început afișare (ISO 8601 cu fus orar)" value={configuration.featuredFrom??undefined} optional/>
        <Field name="featuredUntil" label="Sfârșit afișare (ISO 8601 cu fus orar)" value={configuration.featuredUntil??undefined} optional/>
      </div>
      <GuideFields guides={configuration.guides}/>
    </MutationForm>:<div className="summary-card">
      <ValueList fields={[["Experiență recomandată",experience?.title??"—"],["Început afișare",RomanianDate(configuration.featuredFrom)],
        ["Sfârșit afișare",RomanianDate(configuration.featuredUntil)],["Ghiduri",configuration.guides.map(article=>article.title).join(", ")||"—"]]}/>
    </div>}
  </>;
}

const dayKey = (date: Date) => new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Bucharest",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
const atDay = (day: string) => new Date(day+"T12:00:00Z");
function shift(date:Date,days:number) {
  const copy=new Date(date);
  copy.setUTCDate(copy.getUTCDate()+days);
  return copy;
}
function calendarBoundary(date:Date) {
  const day=date.toISOString().slice(0,10);
  const sample=new Date(day+"T00:00:00Z");
  const hour=Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Bucharest",hour:"2-digit",hourCycle:"h23"}).format(sample));
  return new Date(sample.valueOf()-hour*3600000).toISOString();
}

async function Calendar({api,path,id,query,principal}:Props,canManage:boolean) {
  const view=query.view==="month"?"month":query.view==="week"?"week":"agenda";
  const today=dayKey(new Date());
  const selected=/^\d{4}-\d{2}-\d{2}$/.test(query.date??"")&&Number.isFinite(atDay(query.date!).valueOf())?query.date!:today;
  const focus=atDay(selected);
  const monthStart=atDay(selected.slice(0,7)+"-01");
  const weekStart=shift(focus,-((focus.getUTCDay()+6)%7));
  const start=view==="month"?shift(monthStart,-((monthStart.getUTCDay()+6)%7)):view==="week"?weekStart:focus;
  const days=view==="month"?42:7;
  const end=shift(start,days);
  const [organisers,locationPage]=await Promise.all([
    api.get("/v1/staff/adventure/organisers",{query:{limit:100}}),
    principal.permissions.includes("locations.read")?api.get("/v1/staff/locations",{}):undefined,
  ]);
  const locations=locationPage?.items.map(item=>({id:item.id,name:item.name}))??[];
  if (id) {
    const [session,experience]=await Promise.all([
      id==="nou"?undefined:api.get("/v1/staff/adventure/sessions/{id}",{params:{id}}),
      id==="nou"&&query.experienceId?api.get("/v1/staff/adventure/records/{id}",{params:{id:query.experienceId}}):undefined,
    ]);
    return <>{session&&<section className="summary-card" aria-label="Detalii sesiune">
      <SectionHeader title={session.title} actions={<ActionLink href={pathForRecord("experience",session.experience_id)}>Fișa experienței</ActionLink>}/>
      <ValueList fields={[["Dată",RomanianDate(session.starts_at)+" – "+RomanianDate(session.ends_at)],["Organizator",session.organiser],
        ["Locație",session.location??session.meeting_point],["Capacitate",session.capacity],["Confirmări",session.confirmed],
        ["Cereri în așteptare",session.pending],["Stare",state(session.status==="open"&&session.confirmed>=session.capacity?"full":session.status)]]}/>
      {principal.permissions.includes("adventure.enquiries")&&<ActionLink href={"/operatiuni/adventure-solicitari?sessionId="+session.id}>Vezi solicitările sesiunii</ActionLink>}
    </section>}<SessionEditor path={path} record={session} canManage={canManage} experience={experience?.kind==="experience"?{id:experience.id,name:experience.title}:undefined} locations={locations}/></>;
  }
  const status=["scheduled","open","cancelled","completed","postponed"].find(value=>value===query.status) as Params<"listAdventureSessions">["status"];
  const page=await api.get("/v1/staff/adventure/sessions",{query:{...pageQuery(query),universe:universe(query),organiserId:word(query.organiserId),
    locationId:word(query.locationId),experienceId:word(query.experienceId),status,
    upcoming:query.upcoming==="true"?"true":undefined,from:calendarBoundary(start),until:view==="agenda"?undefined:calendarBoundary(end)}});
  const link=(input:Record<string,string|undefined>)=>path+"?"+new URLSearchParams(Object.entries<string|undefined>({...query,...input,offset:undefined})
    .filter((pair):pair is [string,string]=>!!pair[1]));
  const nextMonth=(delta:number)=>new Date(Date.UTC(monthStart.getUTCFullYear(),monthStart.getUTCMonth()+delta,1,12)).toISOString().slice(0,10);
  return <><FilterToolbar path={path} label="Filtre calendar" automatic resetHref={path} className="adventure-filters">
    <input type="hidden" name="view" value={view}/><input type="hidden" name="date" value={selected}/>
    {query.experienceId&&<input type="hidden" name="experienceId" value={query.experienceId}/>}
    {!query.experienceId&&universeFilter(query)}
    {filterSelect("upcoming","Perioadă",{true:"Sesiuni viitoare"},query.upcoming)}
    <Options name="organiserId" label="Organizator" items={organisers.items} value={query.organiserId}/>
    {locations.length>0&&<Options name="locationId" label="Locație" items={locations} value={query.locationId}/>}
    {filterSelect("status","Stare",Object.fromEntries(["scheduled","open","cancelled","completed","postponed"].map(value=>[value,state(value)])),query.status)}
  </FilterToolbar><div className="adventure-actions">
    {(["month","week","agenda"] as const).map(value=><ActionLink key={value} primary={view===value} href={link({view:value})}>
      {{month:"Lună",week:"Săptămână",agenda:"Agendă"}[value]}</ActionLink>)}
    {view!=="agenda"&&<><ActionLink href={link({date:view==="month"?nextMonth(-1):dayKey(shift(focus,-7))})}>Anterior</ActionLink>
      <strong>{new Intl.DateTimeFormat("ro-RO",{month:"long",year:"numeric",timeZone:"Europe/Bucharest"}).format(focus)}</strong>
      <ActionLink href={link({date:view==="month"?nextMonth(1):dayKey(shift(focus,7))})}>Următor</ActionLink></>}
  </div>
  {view==="agenda"?<Registry page={page} path={path} query={query} columns={["Experiență","Început","Organizator","Locație","Locuri","Stare","Acțiuni"]}
    rows={page.items.map(item=>({key:item.id,cells:[item.title,RomanianDate(item.startsAt),item.organiser??"—",item.location??"—",
      item.confirmed+" / "+item.capacity,state(item.status),open(path+"/"+item.id,"Deschide sesiunea")]}))}/>:
    <div className="table-card"><div className="adventure-calendar">{Array.from({length:days},(_,index)=>{
      const date=shift(start,index),key=dayKey(date);
      return <section key={key}><h3>{new Intl.DateTimeFormat("ro-RO",{weekday:"short",day:"numeric",month:"short",timeZone:"Europe/Bucharest"}).format(date)}</h3>
        {page.items.filter(item=>dayKey(new Date(item.startsAt))===key).map(item=><p key={item.id}><ActionLink href={path+"/"+item.id}>{item.title}</ActionLink></p>)}</section>;
    })}</div><Pagination page={page} base={path} state={query} resize/></div>}</>;
}

async function Enquiries({api,path,id,query,principal}:Props) {
  if (id) {
    const item=await api.get("/v1/staff/adventure/enquiries/{id}",{params:{id}});
    const destination=isDestinationNotification(item.consent_reference);
    return <div className="adventure-panels"><section className="summary-card"><SectionHeader title={item.name}/>
      <ValueList fields={[["Referință",item.id],["E-mail",item.email],["Tip",destination?"Notificări pentru destinație":state(item.kind)],
        [destination?"Destinație":"Experiență",item.title],["Trimisă la",RomanianDate(item.created_at)],
        ["Versiunea informării acceptate",item.consent_reference],["Stare",state(item.status)],["Operator",item.assigned_to===principal.id?"Eu":item.assigned_to],
        ...(!destination?[["Telefon",item.phone],["Participanți",item.participant_count],["Experiență declarată",item.experience_level],
          ["Participare",state(item.participation)],["Mesaj original",item.message]] as [string,ReactNode][]:[])]}/>
      {item.session_id&&<ActionLink href={"/operatiuni/adventure-calendar/"+item.session_id}>Vezi sesiunea</ActionLink>}
      <SectionHeader title="Notițe interne"/>{item.notes.map((note,index)=><p key={index}>{note.author} · {RomanianDate(note.at)}<br/>{note.body}</p>)}
    </section><div className="adventure-stack"><MutationForm action={mutate.bind(null,"enquiry",path,id)} title="Actualizează solicitarea" heading={false}>
      <SelectField name="status" label="Stare" options={["new","review","waiting","closed"]} labels={statusLabels} value={item.status}/>
      <label className="adventure-check"><input type="checkbox" name="assignMe"/>Preia solicitarea</label>
      <label className="adventure-check"><input type="checkbox" name="unassign"/>Eliberează alocarea</label>
      <TextField name="note" label="Notă internă" optional/>
    </MutationForm>{item.kind==="participation"&&<MutationForm action={mutate.bind(null,"participation",path,id)}
      title={item.participation==="confirmed"?"Anulează participarea":"Confirmă participarea"} heading={false}
      confirmation="Continui cu actualizarea participării?">
      <input type="hidden" name="status" value={item.participation==="confirmed"?"cancelled":"confirmed"}/>
    </MutationForm>}{item.participation==="confirmed"&&<MutationForm action={mutate.bind(null,"attendance",path,id)} title="Salvează prezența" heading={false}>
      <SelectField name="attendance" label="Prezență după încheiere" options={["attended","absent"]} labels={{attended:"Prezent",absent:"Absent"}} value={item.attendance??undefined}/>
    </MutationForm>}</div></div>;
  }
  const status=["new","review","waiting","closed"].find(value=>value===query.status) as Params<"listAdventureEnquiries">["status"];
  const destinationId=word(query.destinationId);
  const kind=destinationId?undefined:["interest","information","participation"].find(value=>value===query.kind) as Params<"listAdventureEnquiries">["kind"];
  const participation=!destinationId&&(query.participation==="confirmed"||query.participation==="cancelled")?query.participation:undefined;
  const scope=destinationId?`?destinationId=${encodeURIComponent(destinationId)}`:"";
  const page=await api.get("/v1/staff/adventure/enquiries",{query:{...pageQuery(query),q:word(query.q),status,kind,participation,
    experienceId:word(query.experienceId),universe:universe(query),pending:query.pending==="true"?"true":undefined,
    sessionId:destinationId?undefined:word(query.sessionId),destinationId}});
  return <>{destinationId&&<SectionHeader title="Înscrieri pentru destinație" actions={
    <ActionLink href={pathForRecord("destination",destinationId)+"?tab=notificari"}>Fișa destinației</ActionLink>
  }/>}<FilterToolbar path={path} label="Filtre solicitări" automatic resetHref={path+scope} className="adventure-filters">
    {query.experienceId&&<input type="hidden" name="experienceId" value={query.experienceId}/>}
    {query.sessionId&&<input type="hidden" name="sessionId" value={query.sessionId}/>}
    {destinationId&&<input type="hidden" name="destinationId" value={destinationId}/>}
    <SearchInput name="q" label="Caută solicitări" defaultValue={query.q} placeholder="Nume, referință, experiență sau sesiune"/>
    {!destinationId&&universeFilter(query)}
    {filterSelect("pending","Flux",{true:"În lucru"},query.pending)}
    {filterSelect("status","Stare solicitare",{new:"Noi",review:"În evaluare",waiting:"Așteaptă clientul",closed:"Închise"},query.status)}
    {!destinationId&&filterSelect("kind","Tip",{interest:"Interes",information:"Detalii",participation:"Participare"},query.kind)}
    {!destinationId&&filterSelect("participation","Participare",{confirmed:"Confirmată",cancelled:"Anulată"},query.participation)}
  </FilterToolbar><Registry path={path} query={query} page={page} columns={destinationId?
    ["Nume","E-mail","Destinație","Informare acceptată","Stare","Primită","Acțiuni"]:
    ["Client","Tip","Experiență sau destinație","Stare","Participare","Primită","Acțiuni"]}
    rows={page.items.map(item=>{
      const cells=destinationId?[item.name,item.email,item.title??"—",item.consentReference??"—",state(item.status)]:
        [item.name,isDestinationNotification(item.consentReference)?"Notificări destinație":state(item.kind),item.title??"—",state(item.status),state(item.participation)];
      return {key:item.id,cells:[...cells,RomanianDate(item.createdAt),open(path+"/"+item.id+scope,"Deschide solicitarea")]};
    })}/></>;
}
