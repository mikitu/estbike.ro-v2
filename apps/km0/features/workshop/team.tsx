import { registerCounts } from "../../lib/register-counts";
import { WorkQueue, QueueMetrics } from "../../components/work-queue";
import { UserCheck, Clock3, Wrench, Timer } from "lucide-react";
import "./service-register.css";
import Link from "next/link";
import { CalendarDays,ClipboardList,Eye,Pencil,Plus,UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import type { components } from "../../../../packages/contracts/api";
import { ActionLink,IconAction } from "../../components/actions";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable,Feedback,Pagination,ValueList } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop } from "../showroom/directory";
import { keys,link,universeLabels } from "../showroom/model";
import { Locations,OptionalPeople,TimeFields,WorkshopForm,WorkshopPanel,WorkshopStatus,WorkshopTabs } from "./controls";
import { appointments,calendar,categoryNames,dateKey,hour,resourceTypes,today,weekDay,weekStart,type Options,type WorkContext } from "./model";
import { teamAction,type TeamMutation } from "./team-actions";
import { CertificationUpload } from "./team-upload";
import "./workshop.css";

type Member=components["schemas"]["WorkshopTechnicalMember"];
type TeamOptions=components["schemas"]["WorkshopTechnicalOptions"];
type DateWeek=components["schemas"]["WorkshopTechnicalWeek"];
type Workload=components["schemas"]["WorkshopTechnicalWorkload"];
type Cert=Member["certifications"][number];
type State=Record<string,string|undefined>;
const path="/operatiuni/echipa";
const tabs=[["","Echipa"],["competente","Competențe și certificări"],["disponibilitate","Program și disponibilitate"],
  ["resurse","Resurse atelier"],["incarcare","Încărcare operațională"]] as const;
const availability={available:"Timp liber în program",allocated:"Alocat integral",unknown:"Program necunoscut",off:"Indisponibil"} as const;
const certificates={valid:"Valabilă",expiring:"Expiră în 30 de zile",expired:"Expirată",indefinite:"Fără termen",unknown:"De verificat"} as const;
const states={active:"Activ",inactive:"Inactiv"} as const,sales={yes:"Cu intervenții",no:"Fără intervenții"} as const;
const sorts={name:"Nume",role:"Rol",workload:"Intervenții active"} as const;
function choices<T extends {id:string;name:string}>(values:readonly T[]) {
  return Object.fromEntries(values.map(item=>[item.id,item.name]));
}
function duration(minutes:number|null|undefined) {
  return minutes==null?"Necunoscut":(minutes<60?minutes+" min":Math.floor(minutes/60)+" h"+(minutes%60?" "+minutes%60+" min":""));
}

export async function TechnicalTeam({api,principal,query}:WorkContext) {
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",day=dateKey(query.day)??today(),from=weekStart(day);
  const options=await api.get("/v1/staff/workshop/technical-team/options",{});
  const locationId=options.locations.find(item=>item.id===query.locationId)?.id;
  const memberId=reference(query.member),memberLocation=reference(query.memberLocation)??locationId;
  const write=hasAllPermissions(principal,["workshop.appointments.manage"]);
  const edit=write&&query.edit==="1";
  const q=query.q?.slice(0,120),role=options.roles.find(item=>item===query.role),
    certification=keys(certificates).find(key=>key===query.certification),active=keys(states).find(key=>key===query.active),
    available=keys(availability).find(key=>key===query.availability),assigned=keys(sales).find(key=>key===query.assigned),
    sort=keys(sorts).find(key=>key===query.sort),universe=keys(universeLabels).find(key=>key===query.universe),
    competencyId=reference(query.competencyId);
  const state={tab,day,locationId,q,role,certification,active,availability:available,assigned,sort,universe,competencyId};
  const [page,member,week,planning,load,brands]=await Promise.all([
    api.get("/v1/staff/workshop/technical-team",{query:{day,locationId,q,role,certification,active,availability:available,assigned,sort,universe,competencyId,...pageQuery(query.offset,query.limit)}}),
    memberId&&memberLocation?api.get("/v1/staff/workshop/technical-team/member/{id}",{params:{id:memberId},query:{locationId:memberLocation}}):undefined,
    locationId&&["disponibilitate","resurse","incarcare"].includes(tab)?
      api.get("/v1/staff/workshop/technical-team/week",{query:{from,locationId}}):undefined,
    locationId&&["disponibilitate","resurse"].includes(tab)?api.get("/v1/staff/workshop/planning/options",{query:{locationId,includeInactiveResources:tab==="resurse"&&write?"yes":undefined}}):undefined,
    locationId&&tab==="incarcare"?api.get("/v1/staff/workshop/technical-team/workload",{query:{from,locationId}}):undefined,
    write&&(memberId||tab==="competente")&&hasAllPermissions(principal,["manufacturers.read"])?
      api.get("/v1/staff/showroom-manager/manufacturers",{query:{limit:100}}):undefined,
  ]);
  const href=(add:State)=>link(path,{...state,...add});
  const [location,memberName]=[options.locations.find(item=>item.id===locationId)?.name,member?.name];
  const brandOptions=brands?.items.map(item=>({id:item.id,name:item.name}))??[];
  return <div className="taxonomy showroom-workspace workshop-workspace service-register technical-team-workspace operation-stack">
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Service și workshop / Echipă tehnică</nav>
    <WorkQueue title="Echipă tehnică" description="Gestionează echipa atelierului, competențele, disponibilitatea și resursele pentru intervențiile service."
      icon={UsersRound} actions={<div className="showroom-actions">
        <ActionLink href={href({tab:"disponibilitate"})}><CalendarDays size={16}/>Disponibilitate</ActionLink>
        <ActionLink href={link(calendar,{locationId,day})}>Vezi calendarul</ActionLink>
        {write&&<ActionLink primary href={href({nou:"1"})}><Plus size={17}/>Adaugă membru</ActionLink>}
      </div>}>
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    <QueueMetrics label="Indicatori service" items={[
      {icon:UsersRound,label:"Membri în echipă",value:page.summary.members,tone:"blue",href:link(path,{day,locationId,}),active:false},
      {icon:UserCheck,label:"Tehnicieni activi",value:page.summary.active,tone:"green",href:link(path,{day,locationId,active:"active"}),active:!tab&&active==="active"},
      {icon:Clock3,label:"Disponibili în ziua aleasă",value:page.summary.available,tone:"orange",href:link(path,{day,locationId,availability:"available"}),active:!tab&&available==="available"},
      {icon:Wrench,label:"Intervenții în curs",value:page.summary.orders,tone:"red",href:link(path,{day,locationId,tab:"incarcare"}),active:tab==="incarcare"},
      {icon:Timer,label:"Capacitate configurată",value:duration(page.summary.minutes),tone:"purple",href:link(path,{day,locationId,tab:"disponibilitate"}),active:tab==="disponibilitate"}
    ]}/>
    <p className="taxonomy-soft">{location??"Toate atelierele"} · {weekDay.format(new Date(page.summary.from))} – {weekDay.format(new Date(page.summary.to))} · Ora României</p>
    <WorkshopTabs base={path} tabs={tabs} selected={tab} state={{day,locationId}}/>
    <section className="table-card showroom-table-card">
      <FilterToolbar counts={registerCounts(page,"locationId role competencyId active universe certification availability assigned")} automatic path={path} label="Filtre echipă tehnică" className="technical-team-filters" resetHref={link(path,{tab})}>
        <input type="hidden" name="tab" value={tab}/>
        <input type="hidden" name="limit" value={page?.limit ?? 25}/>
        {["","competente"].includes(tab)&&<SearchInput name="q" label="Caută tehnician" defaultValue={q} maxLength={120}
          placeholder="Caută după nume, rol, competență, certificare…"/>}
        <Drop name="locationId" label="Locație" title="Toate atelierele" current={locationId} options={choices(options.locations)}/>
        {tab!==""&&tab!=="competente"&&<label className="technical-team-date">Data de referință<input name="day" type="date" defaultValue={day}/></label>}
        {["","competente"].includes(tab)&&<>
          <Drop name="role" label="Rol" title="Toate rolurile" current={role} options={Object.fromEntries(options.roles.map(item=>[item,item]))}/>
          <Drop name="competencyId" label="Competență" title="Toate competențele" current={competencyId} options={choices(options.competencies)}/>
          <Drop name="active" label="Stare" title="Toate stările" current={active} options={states}/>
          <details className="technical-team-more" open={Boolean(universe||certification||available||assigned||sort)}>
            <summary className="km0-action">Alte filtre</summary><div className="technical-team-more-controls">
          <Drop name="universe" label="Univers" title="Toate universurile" current={universe} options={universeLabels}/>
          <Drop name="certification" label="Stare certificări" title="Toate certificările" current={certification} options={certificates}/>
          <Drop name="availability" label="Disponibilitate" title="Orice disponibilitate" current={available} options={availability}/>
          <Drop name="assigned" label="Intervenții" title="Orice alocare" current={assigned} options={sales}/>
          <Drop name="sort" label="Sortare" title="Nume" current={sort} options={sorts}/>
          </div></details>
        </>}
      </FilterToolbar>
      {!tab&&<DataTable columns={["Nume","Rol","Competențe","Universuri","Certificări","Locație","Intervenții active","Disponibilitate","Stare","Acțiuni"]}
        rows={page.items.map(item=>({key:item.staffId+item.locationId,cells:[
          <Link className="showroom-identity-link workshop-member-link" key="member" href={href({member:item.staffId,memberLocation:item.locationId})}>
            <span aria-hidden="true" className="workshop-initials">{item.name.split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase()}</span>{item.name}
          </Link>,item.role??"—",item.competencies.map(skill=>skill.name).join(", ")||"—",
          item.universes.map(value=>universeLabels[value]).join(", ")||"—",item.certifications.length,item.location,item.orders,
          availability[item.availability],<WorkshopStatus key="status" state={item.active?"confirmed":"cancelled"} label={item.active?"Activ":"Inactiv"}/>,
          <div key="actions" className="showroom-actions">
            <IconAction label="Vezi membrul" href={href({member:item.staffId,memberLocation:item.locationId})}><Eye size={16}/></IconAction>
            {write&&<IconAction label="Editează profilul" href={href({member:item.staffId,memberLocation:item.locationId,edit:"1"})}><Pencil size={16}/></IconAction>}
            <IconAction label="Vezi disponibilitatea la atelier" href={href({tab:"disponibilitate",locationId:item.locationId,technicianId:item.staffId})}><CalendarDays size={16}/></IconAction>
            <IconAction label="Vezi ordinele de lucru" href={link("/operatiuni/ordine",{technicianId:item.staffId,locationId:item.locationId})}><ClipboardList size={16}/></IconAction>
          </div>,
        ]}))} emptyTitle={page.summary.members?"Niciun membru nu corespunde filtrelor":"Nu există încă membri în echipa tehnică."}
        emptyHint={page.summary.members?"Schimbă filtrele pentru a vedea alte rezultate.":"Adaugă un membru folosind un cont staff existent."}/>}
      {tab==="competente"&&<Competencies members={page.items} options={options} brands={brandOptions} write={write} locationId={locationId} state={state}/>}
      {["","competente"].includes(tab)&&<Pagination resize base={path} state={state} page={page}/>}
      {tab==="disponibilitate"&&(week&&planning&&locationId?<Availability week={week} planning={planning} locationId={locationId}
        day={day} technicianId={reference(query.technicianId)} state={state} write={write}/>:
        <Feedback title="Alege atelierul">Selectează o locație pentru program și excepții.</Feedback>)}
      {tab==="resurse"&&(planning&&week&&locationId?<Resources week={week} planning={planning} locationId={locationId} day={day} write={write} state={state}/>:
        <Feedback title="Alege atelierul">Selectează locația pentru a configura resursele.</Feedback>)}
      {tab==="incarcare"&&(load&&week&&locationId?<OperationalLoad load={load} week={week} locationId={locationId}/>:
        <Feedback title="Alege atelierul">Selectează o locație pentru alocări, programări și manoperă.</Feedback>)}
    </section>
    </WorkQueue>
    {write&&query.nou==="1"&&<TaxonomyDrawer title="Adaugă membru" returnTo={href({})} editable>
      <ProfileForm options={options} state={state}/>
    </TaxonomyDrawer>}
    {member&&memberName&&<TaxonomyDrawer title={memberName} returnTo={href({})} editable={edit}>
      <MemberDetail item={member} options={options} brands={brandOptions} write={write} edit={edit}
        editHref={href({member:member.staffId,memberLocation:member.locationId,edit:"1"})}
        state={{...state,memberLocation:member.locationId}}/>
    </TaxonomyDrawer>}
  </div>;
}

function TeamForm({type,id,title,state,children}:{type:TeamMutation;id?:string;title:string;state:State;children:ReactNode}) {
  return <MutationForm title={title} action={teamAction.bind(null,type,id,state)}>{children}</MutationForm>;
}
function ProfileForm({options,state,item}:{options:TeamOptions;state:State;item?:Member}) {
  return <TeamForm type="member" id={item?.staffId} title={item?"Salvează profilul":"Adaugă membrul"} state={state}>
    {item?<><input type="hidden" name="locationId" value={item.locationId}/><input type="hidden" name="revision" value={item.revision}/>
      <p>Locație · {item.location}</p></>:<>
      <Drop name="staffId" label="Membru staff" title="Alege contul existent" options={choices(options.staff)}/>
      <Locations options={options.locations} value={state.locationId}/>
    </>}
    <Field name="role" label="Rol în atelier" value={item?.role??undefined} max={120}/>
    <fieldset><legend>Universuri</legend><div className="workshop-checks">{keys(universeLabels).map(key=>
      <label key={key}><input type="checkbox" name="universes" value={key} defaultChecked={item?.universes.includes(key)}/>{universeLabels[key]}</label>)}</div>
    </fieldset>
    <label>Stare la atelier<select name="active" defaultValue={item?.active===false?"false":"true"}>
      <option value="true">Activ</option><option value="false">Inactiv</option>
    </select></label>
  </TeamForm>;
}
function Competencies({members,options,brands,write,state,locationId}:{members:Member[];options:TeamOptions;
  brands:TeamOptions["staff"];write:boolean;state:State;locationId?:string}) {
  const list=state.competencyId?options.competencies.filter(item=>item.id===state.competencyId):options.competencies.slice(0,6);
  return <div className="showroom-panel">
    <h2>Matrice de competențe</h2>
    {options.competencies.length>6&&!state.competencyId&&<p>Alege o competență din filtre pentru a verifica o coloană suplimentară.</p>}
    {list.length?<DataTable columns={["Membru și locație",...list.map(item=>item.name),"Certificări"]} rows={members.map(item=>({
      key:item.staffId+item.locationId,cells:[
        <Link key="member" className="showroom-identity-link" href={link(path,{...state,member:item.staffId,memberLocation:item.locationId})}>{item.name} · {item.location}</Link>,
        ...list.map(skill=>{const record=item.competencies.find(value=>value.id===skill.id);return record?(record.verifiedAt?"Verificată":"Înregistrată"):"Neatribuită";}),
        item.certifications.length,
      ],
    }))} emptyTitle="Niciun membru pentru matricea selectată"/>:<Feedback title="Nu există competențe definite">Adaugă competențele aprobate pentru atelier.</Feedback>}
    {write&&<div className="showroom-panels">
      <TeamForm type="competency" title="Definește competența" state={state}>
        <Field name="name" label="Denumire competență" max={120}/><Field name="group" label="Categorie" max={120} optional/>
        <Drop name="universe" label="Univers" title="Nespecificat" options={universeLabels}/>
        <Drop name="manufacturerId" label="Producător" title="Nespecificat" options={choices(brands)}/>
      </TeamForm>
      <TeamForm type="requirement" title="Salvează cerința serviciului" state={state}>
        <Locations options={options.locations} value={locationId}/>
        <Drop name="category" label="Serviciu" title="Alege serviciul" options={categoryNames}/>
        <Drop name="competencyId" label="Competență" title="Alege competența" options={choices(options.competencies)}/>
        <label>Regulă<select name="required"><option value="true">Obligatorie și verificată</option><option value="false">Elimină cerința</option></select></label>
      </TeamForm>
      <TeamForm type="certificationRule" title="Salvează cerința de certificare" state={state}>
        <Locations options={options.locations} value={locationId}/>
        <Drop name="category" label="Serviciu" title="Alege serviciul" options={categoryNames}/>
        <Drop name="manufacturerId" label="Producător" title="Alege producătorul" options={choices(brands)}/>
        <Field name="title" label="Titlul exact al certificării" max={120}/>
        <label>Regulă<select name="required"><option value="true">Obligatorie, verificată și valabilă</option><option value="false">Elimină cerința</option></select></label>
      </TeamForm>
    </div>}
    {!!options.requirements.length&&<DataTable columns={["Atelier","Serviciu","Competență obligatorie"]} rows={options.requirements
      .filter(item=>!locationId||item.locationId===locationId).map(item=>({key:item.locationId+item.category+item.competencyId,cells:[
        options.locations.find(loc=>loc.id===item.locationId)?.name??"Atelier inactiv",
        categoryNames[item.category as keyof typeof categoryNames]??item.category,
        options.competencies.find(skill=>skill.id===item.competencyId)?.name??"—",
      ]}))}/>}
    {!!options.certificationRequirements.length&&<DataTable columns={["Atelier","Serviciu","Producător","Certificare obligatorie"]}
      rows={options.certificationRequirements.filter(item=>!locationId||item.locationId===locationId).map(item=>({
        key:item.id,cells:[options.locations.find(loc=>loc.id===item.locationId)?.name??"Atelier inactiv",
          categoryNames[item.category as keyof typeof categoryNames]??item.category,item.manufacturer,item.title],
      }))}/>}

  </div>;
}
function MemberDetail({item,options,brands,write,edit,editHref,state}:{item:Member;options:TeamOptions;brands:TeamOptions["staff"];
  write:boolean;edit:boolean;editHref:string;state:State}) {
  return <div className="operation-stack member-profile">
    <ValueList fields={[["Rol",item.role??"—"],["Atelier",item.location],["Stare",item.active?"Activ":"Inactiv"],
      ["Universuri",item.universes.map(value=>universeLabels[value]).join(", ")||"—"]]}/>
    {write&&!edit&&<ActionLink href={editHref}><Pencil size={16}/>Editează profilul</ActionLink>}
    {edit&&<ProfileForm item={item} options={options} state={state}/>}
    <WorkshopPanel title="Competențe">
      <DataTable columns={["Competență","Verificare","Operator"]} rows={item.competencies.map(skill=>({key:skill.id,cells:[
        skill.name,skill.verifiedAt?dateTime(skill.verifiedAt):"De verificat",skill.verifiedBy??"—",
      ]}))} emptyTitle="Nu există competențe asociate"/>
    {write&&<details className="member-add"><summary>Gestionează competențele</summary><TeamForm type="assign" id={item.staffId} title="Salvează competența membrului" state={state}>
      <Drop name="competencyId" label="Competență" title="Alege competența" options={choices(options.competencies)}/>
      <label>Verificare<select name="state"><option value="recorded">Înregistrată</option><option value="verified">Verificată</option>
        <option value="inactive">Dezasociază</option></select></label>
      <Field name="note" label="Observații" max={500} optional/>
    </TeamForm></details>}
    </WorkshopPanel>
    <WorkshopPanel title="Certificări">
      {item.certifications.map(cert=><details key={cert.id}>
        <summary>{cert.title} · {certificates[cert.status]}</summary>
        <ValueList fields={[["Emitent",cert.issuer],["Producător",cert.manufacturer??"—"],["Referință",cert.reference||"—"],
          ["Emisă",cert.issuedOn??"—"],["Expiră",cert.expiresOn??"—"],["Operator",cert.verifiedBy??"—"],["Observații",cert.notes||"—"]]}/>
        {write&&<>{cert.evidence.map(file=><ActionLink key={file.id} href={"/workshop-evidence/"+file.id}>Descarcă {file.filename}</ActionLink>)}
          <CertificationUpload id={cert.id}/><CertificationForm item={item} brands={brands} state={state} cert={cert}/></>}
      </details>)}
      {!item.certifications.length&&<p>Nu există certificări asociate.</p>}
    {write&&<details className="member-add"><summary>Adaugă certificare</summary><CertificationForm item={item} brands={brands} state={state}/></details>}
    </WorkshopPanel>
  </div>;
}
function CertificationForm({item,brands,state,cert}:{item:Member;brands:TeamOptions["staff"];state:State;cert?:Cert}) {
  const manufacturers=choices(brands);
  if (cert?.manufacturerId&&cert.manufacturer) manufacturers[cert.manufacturerId]=cert.manufacturer;
  return <TeamForm type="certification" id={item.staffId} title={cert?"Actualizează certificarea":"Înregistrează certificarea"} state={state}>
    {cert&&<><input type="hidden" name="certificationId" value={cert.id}/><input type="hidden" name="revision" value={cert.revision}/></>}
    <Field name="title" label="Titlu certificare" max={120} value={cert?.title}/>
    <Field name="issuer" label="Emitent" max={120} value={cert?.issuer}/>
    <Drop name="manufacturerId" label="Producător" title="Nespecificat" current={cert?.manufacturerId??undefined} options={manufacturers}/>
    <Field name="reference" label="Referință" max={120} value={cert?.reference} optional/>
    <Field name="issuedOn" label="Data emiterii" type="date" value={cert?.issuedOn??undefined} optional/>
    <Field name="expiresOn" label="Data expirării" type="date" value={cert?.expiresOn??undefined} optional/>
    <div className="workshop-checks">
      <label><input type="checkbox" name="indefinite" defaultChecked={cert?.indefinite}/>Fără termen de expirare</label>
      <label><input type="checkbox" name="verified" defaultChecked={Boolean(cert?.verifiedAt)}/>Dovadă verificată</label>
    </div>
    <Field name="notes" label="Observații" max={500} value={cert?.notes} optional/>
    <label>Stare<select name="active" defaultValue="true"><option value="true">Activă</option>
      {cert&&<option value="false">Retrage certificarea</option>}</select></label>
  </TeamForm>;
}
function Availability({week,planning,locationId,day,technicianId,state,write}:{week:DateWeek;planning:Options;locationId:string;day:string;
  technicianId?:string;state:State;write:boolean}) {
  const rows=week.days.filter(item=>item.day===day)[0]?.rows??[];
  const technicians=planning.technicians.filter(item=>!technicianId||item.id===technicianId);
  return <div className="showroom-panel">
    <h2>Disponibilitate săptămânală</h2>
    <DataTable columns={["Tehnician",...week.days.map(item=>weekDay.format(new Date(item.day)))]} rows={technicians.map(item=>({
      key:item.id,cells:[item.name,...week.days.map(date=>{
        const row=date.rows.find(record=>record.target==="technician"&&record.id===item.id);
        if (row?.available==null) return "—";
        return <div key={date.day}>{hour(row.open)}–{hour(row.close)}<small className="taxonomy-soft">
          {duration(row.available)} planificabile · {duration(row.allocated)} alocate</small></div>;
      })],
    }))} emptyTitle="Nu există tehnicieni activi la acest atelier"/>
    <ActionLink href={link(calendar,{locationId,day,technicianId})}>Vezi programările din calendar</ActionLink>
    <WorkshopPanel title="Pauze și excepții în ziua selectată">
      <DataTable columns={["Resursă sau persoană","Interval","Motiv","Acțiuni"]} rows={rows.flatMap(item=>item.blocks.map(block=>({
        key:block.id,cells:[item.name,hour(block.begin)+"–"+hour(block.end),block.reason,
          write?<WorkshopForm key={block.id} operation="unblock" id={block.id} parent="team" state={state} title="Eliberează intervalul"
            confirmation="Confirmi eliberarea intervalului?"/>:"—"],
      })))} emptyTitle="Nu există excepții în ziua aleasă"/>
    </WorkshopPanel>
    {write&&<div className="showroom-panels">
      <WorkshopForm operation="hours" parent="team" state={state} title="Configurează programul">
        <input type="hidden" name="locationId" value={locationId}/>
        <label>Zi recurentă<select name="weekday" defaultValue={String(new Date(day).getUTCDay()||7)}>
          {["Luni","Marți","Miercuri","Joi","Vineri","Sâmbătă","Duminică"].map((value,index)=><option key={value} value={index+1}>{value}</option>)}
        </select></label>
        <OptionalPeople options={planning} technician={technicianId}/>
        <TimeFields/>
        <Field name="validFrom" label="Valabil de la" type="date" optional/>
        <Field name="validUntil" label="Valabil până la" type="date" optional/>
      </WorkshopForm>
      <WorkshopForm operation="block" parent="team" state={state} title="Înregistrează pauză sau absență">
        <input type="hidden" name="locationId" value={locationId}/>
        <Field name="day" label="Data" type="date" value={day}/><OptionalPeople options={planning} technician={technicianId}/>
        <TimeFields/><Field name="reason" label="Motiv operațional" max={250}/>
      </WorkshopForm>
    </div>}
  </div>;
}
function Resources({week,planning,locationId,day,write,state}:{week:DateWeek;planning:Options;locationId:string;day:string;write:boolean;state:State}) {
  const rows=week.days.find(item=>item.day===day)?.rows??[];
  return <div className="showroom-panel">
    <h2>Resurse atelier</h2>
    <DataTable columns={["Resursă","Tip","Stare","Locuri simultane","Program","Minute planificabile","Minute ocupate"]} rows={planning.resources.map(item=>{
      const row=rows.find(record=>record.target==="resource"&&record.id===item.id);
      return {key:item.id,cells:[item.name,resourceTypes[item.type],item.active?"Activă":"Inactivă",item.capacity,row?.open==null?"Necunoscut":hour(row.open)+"–"+hour(row.close),
        duration(row?.available),duration(row?.allocated)]};
    })} emptyTitle="Nu există resurse active" emptyHint="Configurează resursele atelierului pentru a le aloca în calendar."/>
    {write&&<WorkshopForm operation="resource" parent="team" state={state} title="Salvează resursa">
      <input type="hidden" name="locationId" value={locationId}/>
      <Drop name="resourceId" label="Resursă existentă" title="Resursă nouă" options={choices(planning.resources)}/>
      <Field name="name" label="Denumire resursă" max={120}/>
      <Drop name="resourceType" label="Tip resursă" title="Alege tipul" options={resourceTypes}/>
      <label>Locuri simultane<input name="capacity" type="number" min="1" max="20" placeholder="1 pentru resurse noi"/></label>
      <label>Stare<select name="active"><option value="true">Activă</option><option value="false">Inactivă</option></select></label>
    </WorkshopForm>}
    <ActionLink href={link(path,{locationId,day,tab:"disponibilitate"})}>Configurează orarele și blocajele</ActionLink>
  </div>;
}
function OperationalLoad({load,week,locationId}:{load:Workload;week:DateWeek;locationId:string}) {
  return <div className="showroom-panel">
    <h2>Încărcare operațională</h2>
    <p>Programări și manoperă pentru săptămâna selectată. Ordinele și operațiunile deschise reprezintă coada curentă.</p>
    <div className="workshop-capacity-bars" aria-label="Alocarea capacității pe zile">
      {week.days.map(date=>{
        const technicians=date.rows.filter(row=>row.target==="technician"&&row.available!==null);
        const total=technicians.reduce((count,row)=>count+(row.available??0),0);
        const booked=technicians.reduce((count,row)=>count+row.allocated,0);
        const label=weekDay.format(new Date(date.day));
        return <div key={date.day}><span>{label}</span>{total>0?
          <meter aria-label={"Capacitate alocată "+label} min={0} max={total} value={Math.min(booked,total)}/>:<span>—</span>}
          <small>{technicians.length?duration(booked)+" / "+duration(total):"Orar necunoscut"}</small>
        </div>;
      })}
    </div>
    <DataTable columns={["Tehnician","Programări","Timp programat","Ordine active","Operațiuni deschise","Manoperă estimată","Manoperă înregistrată","Capacitate configurată"]}
      rows={load.items.map(item=>{
        const capacity=week.days.flatMap(day=>day.rows.filter(row=>row.target==="technician"&&row.id===item.staffId&&row.available!==null));
        return {key:item.staffId??"unassigned",cells:[
          item.staffId?load.staff.find(person=>person.id===item.staffId)?.name??"Membru anterior":"Nealocat",
          item.appointments,duration(item.scheduledMinutes),item.activeOrders,item.operations,duration(item.expectedMinutes),
          duration(item.actualMinutes),duration(capacity.length?capacity.reduce((total,row)=>total+(row.available??0),0):null),
        ]};
      })}/>
    <div className="showroom-actions">
      <ActionLink href={link(appointments,{locationId,tab:"nealocate"})}>Programări nealocate</ActionLink>
      <ActionLink href={link("/operatiuni/ordine",{locationId,tab:"atentie"})}>Intervenții care necesită atenție</ActionLink>
    </div>
  </div>;
}
