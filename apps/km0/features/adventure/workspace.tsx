import { registerCounts } from "../../lib/register-counts";
import { demoChoices, demoValue } from "../../lib/data-scope";
import { PlaceEditor } from "./place-editor";
import { Register, Badge, Identity, editorialStates, partnerStates, requestStates } from "./register";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { Verification } from "./verification";
import { ExperienceCalendar } from "./experience-calendar";
import { ExperienceStudio } from "./experience-studio";
import { Suspense } from "react";
import { DashboardLoading } from "../../components/dashboard";
import { AdventureDashboard } from "./dashboard";
import { DailyTipsWorkspace } from "../daily-tips/workspace";
import { EditorialWorkspace } from "../editorial/workspace";
import { CalendarDays, ChevronRight, Compass } from "lucide-react";
import type { ReactNode } from "react";
import type { operations } from "../../../../packages/contracts/api";
import { ApiError } from "../../../../packages/api-client";
import { ActionLink, IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { FilterToolbar } from "../../components/filter-toolbar";
import { Feedback, PageHeader, SectionHeader, ValueList } from "../../components/management";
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
const dataFilter = (query:Query) => filterSelect("demo","Tipul datelor",demoChoices,demoValue(query.demo));
const universeFilter = (query:Query) => filterSelect("universe","Univers",universeLabels,query.universe);
const open = (path:string,label:string) => <IconAction href={path} label={label}><ChevronRight size={16}/></IconAction>;
const state = (value:string|null) => value ? (statusLabels as Record<string,string>)[value]??value : "—";
const isDestinationNotification = (consent?:string|null) => consent?.startsWith("adventure-destination-notification-");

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
      return <PlaceEditor record={record} kind={kind} path={path} tab={query.tab}>{body}</PlaceEditor>;
    } else {
      const filters:Params<"listAdventureRecords">={...pageQuery(query),demo:demoValue(query.demo),q:word(query.q),universe:universe(query),publication:publication(query),
        sort:query.sort==="title"?"title":query.sort==="featured"?"featured":"updated"};
      const page=await api.get("/v1/staff/adventure/content/{kind}",{params:{kind},query:filters});
      const columns=kind==="destination"?["Destinație","Universuri","Trasee","Experiențe"]:
        kind==="route"?["Traseu","Universuri","Distanță","Dificultate","Acces","Verificare"]:
          ["Experiență","Universuri","Organizator","Stare operațională","Următoarea sesiune","Participare și tarifare"];
      return <Register section={section as keyof typeof records} path={path} query={query} page={page}
        choices={editorialStates} count={publication=>api.get("/v1/staff/adventure/content/{kind}",{params:{kind},query:{...filters,publication,limit:1,offset:0}})}
        actions={canManage&&<ActionLink primary href={path+"/nou"}>Adaugă fișă</ActionLink>}
        filters={<>
        <div>Denumire<SearchInput name="q" label="Caută în registru" defaultValue={query.q} placeholder="Caută după denumire"/></div>
        {universeFilter(query)}{dataFilter(query)}{filterSelect("publication","Publicare",publicationLabels,query.publication)}
        {filterSelect("sort","Sortare",{updated:"Ultima modificare",title:"Denumire",featured:"Recomandate"},query.sort??"updated")}
        </>} columns={[...columns,"Publicare","Actualizat","Acțiuni"]}
        rows={page.items.map(item=>{
          const universes=item.universes.map(id=>universeLabels[id]).join(", ");
          const d=item.details;
          const detail=kind==="destination"?d.region:kind==="route"?d.activity:d.type;
          const values=kind==="destination"?[item.routeCount,item.experienceCount]:
            kind==="route"?[typeof d.distanceMeters==="number"?d.distanceMeters/1000+" km":"—",
              String(d.difficulty??"—"),<Badge key="access" value={item.access}>{state(item.access)}</Badge>,<Badge key="check" value={item.verification}>{state(item.verification)}</Badge>]:
              [item.organiser??"—",<Badge key="op" value={String(d.operationalStatus??"")}>{state(typeof d.operationalStatus==="string"?d.operationalStatus:null)}</Badge>,RomanianDate(item.nextSession),
                <span key="mode">{state(typeof d.mode==="string"?d.mode:null)}<small>{state(typeof d.pricing==="string"?d.pricing:null)}</small></span>];
          return {key:item.id,cells:[<Identity key="title" name={item.title} detail={[detail,item.isDemo?"Demo":null].filter(Boolean).join(" · ")}
            media={<DashboardThumbnail src={item.hero?adventureAsset(item.hero.reference,item.hero.id):undefined}/>}/>,universes||"—",...values,
            <Badge key="status" value={item.publication}>{publicationLabels[item.publication]}</Badge>,RomanianDate(item.updatedAt),open(path+"/"+item.id,"Deschide "+item.title)]};
        })}/>;
    }
  } else if (section==="adventure-calendar") {
    body=await Calendar(props,canManage);
    if(!id)return body;
    actions=<ActionLink href={path}>Înapoi la calendar</ActionLink>;
  } else if (section==="adventure-organizatori") {
    if (id) {
      const record=id==="nou"?undefined:await api.get("/v1/staff/adventure/organisers/{id}",{params:{id}});
      body=<OrganiserEditor record={record} path={path} canManage={canManage} canPublish={canPublish}/>;
      actions=<ActionLink href={path}>Înapoi la registru</ActionLink>;
    } else {
      const relationship=(["prospective","active","inactive"] as const).find(v=>v===query.relationship);
      const verified=partnerStates.find(([v])=>v===query.verified)?.[0];
      const q=word(query.q);
      const page=await api.get("/v1/staff/adventure/organisers",{query:{...pageQuery(query),q,relationship,demo:demoValue(query.demo),verified}});
      return <Register section={section} path={path} query={query} page={page} field="verified" choices={partnerStates}
        count={value=>api.get("/v1/staff/adventure/organisers",{query:{q,relationship,demo:demoValue(query.demo),verified:value,limit:1}})}
        actions={canManage&&<ActionLink primary href={path+"/nou"}>Adaugă organizator</ActionLink>}
        filters={<><div>Organizator<SearchInput name="q" label="Organizator" defaultValue={q} placeholder="Caută după nume"/></div>
          {dataFilter(query)}{filterSelect("verified","Verificare",{true:"Verificat",false:"În evaluare"},verified)}
          {filterSelect("relationship","Relație",{prospective:"În discuție",active:"Activă",inactive:"Inactivă"},relationship)}</>}
        columns={["Organizator","Tip","Verificare","Relație","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[<Identity key="name" name={item.name}/>,({estbike:"EST BIKE",guide:"Ghid",club:"Club",provider:"Furnizor"} as Record<string,string>)[item.kind],
          <Badge key="check" value={item.verified?"verified":"review"}>{item.verified?"Verificat":"În evaluare"}</Badge>,<Badge key="relation" value={item.relationship}>{state(item.relationship)}</Badge>,open(path+"/"+item.id,"Deschide "+item.name)]}))}/>;
    }
  } else if (section==="adventure-solicitari") {
    body=await Enquiries(props);
    if(!id)return body;
    actions=id&&<ActionLink href={query.destinationId?`${path}?destinationId=${encodeURIComponent(query.destinationId)}`:path}>Înapoi la solicitări</ActionLink>;
  } else if (section==="adventure-verificare") {
    return <Verification api={api} path={path} query={query} paging={pageQuery({...query,limit:query.limit??"10"})}/>;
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

async function Calendar({api,path,id,query,principal}:Props,canManage:boolean) {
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
  return <ExperienceCalendar api={api} path={path} manage={canManage} query={query} paging={pageQuery(query)}
    filters={{demo:demoValue(query.demo),universe:universe(query),organiserId:word(query.organiserId),locationId:word(query.locationId),
      experienceId:word(query.experienceId),status,upcoming:query.upcoming==="true"?"true":undefined}}
    toolbar={(view,selected,page)=>
    <FilterToolbar counts={registerCounts(page,"universe demo upcoming organiserId locationId status")} key={JSON.stringify(query)} path={path} label="Filtre calendar" automatic resetHref={path+"?view="+view+"&date="+selected} className="cal-filters">
    <input type="hidden" name="view" value={view}/><input type="hidden" name="date" value={selected}/>
    {query.experienceId&&<input type="hidden" name="experienceId" value={query.experienceId}/>}
    {!query.experienceId&&universeFilter(query)}
    {dataFilter(query)}{filterSelect("upcoming","Perioadă",{true:"Sesiuni viitoare"},query.upcoming)}
    <Options name="organiserId" label="Organizator" items={organisers.items} value={query.organiserId}/>
    {locations.length>0&&<Options name="locationId" label="Locație" items={locations} value={query.locationId}/>}
    {filterSelect("status","Stare",Object.fromEntries(["scheduled","open","cancelled","completed","postponed"].map(value=>[value,state(value)])),query.status)}
  </FilterToolbar>}/>;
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
  const filters:Params<"listAdventureEnquiries">={...pageQuery(query),demo:demoValue(query.demo),q:word(query.q),status,kind,participation,
    experienceId:word(query.experienceId),universe:universe(query),pending:query.pending==="true"?"true":undefined,
    sessionId:destinationId?undefined:word(query.sessionId),destinationId};
  const page=await api.get("/v1/staff/adventure/enquiries",{query:filters});
  return <Register section="adventure-solicitari" page={page} query={query} path={path} reset={path+scope}
    field="status" choices={requestStates} count={value=>api.get("/v1/staff/adventure/enquiries",{query:{...filters,status:value,limit:1,offset:0}})}
    actions={destinationId&&
    <ActionLink href={pathForRecord("destination",destinationId)+"?tab=notificari"}>Fișa destinației</ActionLink>
  } filters={<>
    {query.experienceId&&<input type="hidden" name="experienceId" value={query.experienceId}/>}
    {query.sessionId&&<input type="hidden" name="sessionId" value={query.sessionId}/>}
    {destinationId&&<input type="hidden" name="destinationId" value={destinationId}/>}
    <div>Căutare<SearchInput name="q" label="Caută solicitări" defaultValue={query.q} placeholder="Nume, referință, experiență sau sesiune"/></div>
    {!destinationId&&universeFilter(query)}
    {dataFilter(query)}{filterSelect("pending","Flux",{true:"În lucru"},query.pending)}
    {filterSelect("status","Stare solicitare",{new:"Noi",review:"În evaluare",waiting:"Așteaptă clientul",closed:"Închise"},query.status)}
    {!destinationId&&filterSelect("kind","Tip",{interest:"Interes",information:"Detalii",participation:"Participare"},query.kind)}
    {!destinationId&&filterSelect("participation","Participare",{confirmed:"Confirmată",cancelled:"Anulată"},query.participation)}
  </>} columns={destinationId?
    ["Nume","E-mail","Destinație","Informare acceptată","Stare","Primită","Acțiuni"]:
    ["Client","Tip","Experiență sau destinație","Stare","Participare","Primită","Acțiuni"]}
    rows={page.items.map(item=>{
      const name=<Identity key="name" name={item.name}/>;
      const badge=<Badge key="status" value={item.status}>{state(item.status)}</Badge>;
      const cells=destinationId?[name,item.email,item.title??"—",item.consentReference??"—",badge]:
        [name,isDestinationNotification(item.consentReference)?"Notificări destinație":state(item.kind),item.title??"—",badge,<Badge key="participation" value={item.participation}>{state(item.participation)}</Badge>];
      return {key:item.id,cells:[...cells,RomanianDate(item.createdAt),open(path+"/"+item.id+scope,"Deschide solicitarea")]};
    })}/>;
}
