import { EditorTabs, EditorCard } from "../../components/entity-editor";
import { DashboardThumbnail } from "../../components/dashboard-thumbnail";
import { Itinerary } from "./itinerary";
import type { ReactNode } from "react";
import { AdventureTrack } from "./track";
import { CataloguePicker } from "../../components/catalogue-picker";
import { RecommendationTarget } from "./recommendation-target";
import { ActionLink } from "../../components/actions";
import { Feedback, SectionHeader, ValueList } from "../../components/management";
import { Field, SelectField, TextField } from "../../components/operations";
import { MutationForm } from "../../components/mutation-form";
import { mutate } from "./actions";
import { type AdventureOrganiser,type AdventureRecord,type AdventureSession,type AdventureWrite, publicationLabels,statusLabels,universeLabels,pathForRecord } from "./config";

type Option = {id:string;name:string};
type EditorProps = { path:string; canManage:boolean; canPublish:boolean };
export const adventureAsset = (reference: string|null, id: string) => reference?.startsWith("/assets/") && process.env.ESTBIKE_SITE_BASE_URL
  ? new URL(reference,process.env.ESTBIKE_SITE_BASE_URL).href : reference ?? "/adventure-media/"+id;

export const RomanianDate = (value: string | null | undefined) => value ? new Intl.DateTimeFormat("ro-RO",{
  timeZone:"Europe/Bucharest",dateStyle:"medium",timeStyle:"short",
}).format(new Date(value)) : "—";
const string = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value) : undefined;
const check = (name:string,label:string,checked=false) => <label className="adventure-check"><input type="checkbox" name={name} defaultChecked={checked}/>{label}</label>;
const grid = (children: ReactNode) => <div className="adventure-fields">{children}</div>;
const revision = (value: number | undefined) => value && <input type="hidden" name="revision" value={value}/>;
const input = (data: Record<string,unknown>,name:string,label:string,type="text") =>
  <Field name={name} label={label} value={string(data[name])} optional type={type}/>;
const textarea = (data: Record<string,unknown>,name:string,label:string) =>
  <TextField name={name} label={label} value={string(data[name])} optional max={12000}/>;
const list = (value:unknown) => Array.isArray(value)?value.join("\n"):undefined;
const pointLines = (value:unknown) => Array.isArray(value)?value.map(point=>{
  const fields=[point.name,point.description??""];
  if (point.position) fields.push(point.position.latitude,point.position.longitude);
  return fields.join(" | ");
}).join("\n"):undefined;
const rangeFields = (value:unknown,prefix:string,title:string) => {
  const range=value as {min?:number,max?:number}|undefined;
  return <><Field name={prefix+"Min"} label={title+" minim"} type="number" optional value={string(range?.min)}/>
    <Field name={prefix+"Max"} label={title+" maxim"} type="number" optional value={string(range?.max)}/></>;
};

export function GuideFields({guides,max=10}:{guides:readonly {id:string;title:string}[];max?:number}) {
  return <fieldset className="adventure-fields"><legend>Articole publicate</legend>
    <input type="hidden" name="showGuides" value="1"/>
    {guides.map((article,index)=><CataloguePicker key={article.id} kind="adventureArticle" name="guideId" combobox required={false}
      label={"Articol asociat "+(index+1)} selected={{id:article.id,label:article.title}}/>)}
    {guides.length<max&&<CataloguePicker kind="adventureArticle" name="guideId" label="Adaugă un articol" combobox required={false}/>}
  </fieldset>;
}

export function Options({name,label,items,value,required=false}:{name:string;label:string;items:Option[];value?:string;required?:boolean}) {
  return <label>{label}<select name={name} defaultValue={value ?? ""} data-searchable-select required={required}>
    <option value="">Alege</option>{items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>;
}

export function RecordEditor({record,kind,path,canManage,canPublish,organisers,tab}: EditorProps & {
  record?:AdventureRecord; kind:AdventureWrite["kind"]; organisers:Option[]; tab:string;
}) {
  const data = record?.details ?? {};
  const blocks = Object.fromEntries(record?.blocks.map(block=>[block.type,block.text]) ?? []);
  const tabs = [
    ["general","Prezentare generală"],["editorial","Conținut editorial"],
    ...(kind==="destination"?[["localizare","Localizare și puncte de interes"]]:[]),
    ...(kind==="route"?[["traseu","Caracteristici traseu"],["gpx","Hartă și GPX"],["acces","Acces, restricții și dovezi"]]:[]),
    ...(kind==="experience"?[["itinerar","Itinerar"],["conditii","Condiții de participare"],["sesiuni","Sesiuni și solicitări"]]:[]),
    ["asocieri","Asocieri"],["media","Galerie media"],["recomandari","Recomandări"],["previzualizare","Previzualizare"],
    ["publicare","SEO și publicare"],["istoric","Istoric și audit"],
  ];
  if (!record && !canManage) return <Feedback title="Acces restricționat">Ai nevoie de dreptul de administrare pentru a crea o fișă.</Feedback>;
  const groups: Record<string,ReactNode> = {
    general:<div className="place-overview"><EditorCard title="Identitatea traseului">
      <div className="adventure-fields">
      <Field name="title" label="Denumire" value={record?.title}/><Field name="slug" label="Adresă URL" value={record?.slug}/>
      {input(data,"subtitle","Subtitlu")}</div>
      <TextField name="summary" label="Descriere scurtă" value={record?.summary} max={12000}/>
      </EditorCard><EditorCard title="Încadrare și discipline"><div className="place-checks">{check("featured","Conținut recomandat",record?.featured)}
      {kind!=="destination"&&!record?.isDemo&&check("editorialConcept",kind==="route"?"Propunere de itinerariu":"Idee de experiență",record?.editorialConcept)}
      </div>
      <fieldset className="adventure-choices"><legend>Universuri</legend>{Object.entries(universeLabels).map(([id,label])=>
        <label key={id} className="adventure-check"><input type="checkbox" name="universe" value={id}
          defaultChecked={record?.universes.includes(id as AdventureWrite["universes"][number])}/>{label}</label>)}</fieldset>
      <TextField name="disciplines" label="Discipline (univers / disciplină, câte una pe rând)" optional
        value={record?.disciplines.map(item=>item.universe+" / "+item.discipline).join("\n")}/>
    </EditorCard></div>,
    editorial:grid(<>{Object.entries({introduction:"Introducere",highlights:"Repere",expectations:"Ce vei face",practical:"Informații practice",
      safety:"Informații de siguranță",equipment:"Echipament recomandat",faq:"Întrebări frecvente",related:"Conținut asociat"}).map(([name,label])=>
      <TextField key={name} name={name==="safety"?"blockSafety":name} label={label} value={blocks[name]} optional max={12000}/>)}</>),
    localizare:grid(<>{input(data,"countryCode","Cod țară ISO")}{input(data,"region","Regiune")}{input(data,"locality","Localitate")}
      {input(data.position as Record<string,unknown> ?? {},"latitude","Latitudine")}{input(data.position as Record<string,unknown> ?? {},"longitude","Longitudine")}
      {input(data,"geographyType","Tip de reper geografic")}{input(data,"surfaceHectares","Suprafață de referință a lacului (ha)","number")}
      {input(data,"geographySource","Sursă geografică (HTTPS)")}
      {input(data,"sortOrder","Ordine de afișare","number")}
      <TextField name="points" label="Puncte de interes (denumire | descriere | latitudine | longitudine, câte unul pe rând)" optional
        value={pointLines(data.points)}/></>),
    traseu:grid(<>{input(data,"activity","Activitate")}
      <Options name="routeType" label="Tip traseu" value={string(data.type)} items={[{id:"loop",name:"Circuit"},{id:"point_to_point",name:"Punct la punct"},{id:"out_and_back",name:"Dus–întors"}]}/>
      {input(data,"difficulty","Dificultate fizică")}{input(data,"technicalDifficulty","Dificultate tehnică")}{input(data,"assessmentSource","Sursa evaluării")}
      {input(data,"distanceMeters","Distanță (m)","number")}{input(data,"durationMinutes","Durată (min)","number")}
      {input(data,"elevationGainMeters","Urcare (m)","number")}{input(data,"elevationLossMeters","Coborâre (m)","number")}
      {input(data,"minimumElevationMeters","Altitudine minimă (m)","number")}{input(data,"maximumElevationMeters","Altitudine maximă (m)","number")}
      {rangeFields(data.planningDistanceMeters,"planningDistance","Estimare distanță (m)")}
      {rangeFields(data.planningDurationMinutes,"planningDuration","Estimare durată (min)")}
      <Options name="electricSuitability" label="Potrivit pentru biciclete electrice" value={typeof data.electricSuitability==="boolean"?(data.electricSuitability?"yes":"no"):undefined}
        items={[{id:"yes",name:"Da"},{id:"no",name:"Nu"}]}/>
      {input(data,"discoveryRank","Ordine în descoperire","number")}
      <TextField name="surfaces" label="Suprafețe (câte una pe rând)" optional value={list(data.surfaces)}/>
      <TextField name="seasons" label="Sezoane (câte unul pe rând)" optional value={list(data.seasons)}/>
      <TextField name="stages" label="Etape (titlu | descriere, câte una pe rând)" max={12000} optional
        value={Array.isArray(data.stages)?data.stages.map(stage=>stage.title+" | "+stage.description).join("\n"):undefined}/>
      <TextField name="points" label="Puncte de interes (denumire | descriere | latitudine | longitudine, câte unul pe rând)" optional
        value={pointLines(data.points)}/></>),
    itinerar:record&&kind==="experience"&&<>
      {grid(<>{input(data,"nights","Nopți","number")}{input(data,"audience","Public")}
        {input(data,"activity","Activitate")}{input(data,"difficulty","Dificultate fizică")}
        {input(data,"technicalDifficulty","Dificultate tehnică")}{textarea(data,"assessmentSource","Baza evaluării")}
        {textarea({notes:(data.verification as {notes?:string})?.notes},"notes","Dovezi și restricții")}
        {input({verifiedOn:(data.verification as {verifiedOn?:string})?.verifiedOn},"verifiedOn","Data verificării","date")}
        <TextField name="points" label="Repere (denumire | descriere | latitudine | longitudine)" optional value={pointLines(data.points)}/>
      </>)}
      <h3>Sfaturi Nea Gică</h3>
      {(record.availableTips??[]).map(t=><label key={t.id} className="adventure-check"><input name="dailyTip" type="checkbox" value={t.id} defaultChecked={record.dailyTipIds?.includes(t.id)}/>{t.headline}</label>)}
      {!record.availableTips?.length&&<p>Nu există sfaturi publicate în universurile selectate.</p>}
      <Itinerary record={record} key={record.revision}/>
    </>,
    conditii:grid(<>{input({experienceType:data.type},"experienceType","Tip experiență")}{input(data,"participationLevel","Nivel de participare")}
      {input(data,"minimumAge","Vârstă minimă","number")}{input(data,"durationMinutes","Durată (min)","number")}
      {rangeFields(data.planningDurationMinutes,"planningDuration","Estimare durată (min)")}
      {input(data,"discoveryRank","Ordine în descoperire","number")}
      <TextField name="seasons" label="Sezoane (câte unul pe rând)" optional value={list(data.seasons)}/>
      {input(data,"minimumParticipants","Număr minim de participanți","number")}{input(data,"maximumParticipants","Număr maxim de participanți","number")}
      <SelectField name="operationalStatus" label="Stare operațională" options={["planning","active","paused","ended"]} labels={statusLabels} value={string(data.operationalStatus)??"planning"}/>
      <SelectField name="mode" label="Mod de participare" options={["interest","information","participation","external"]} labels={statusLabels} value={string(data.mode)??"interest"}/>
      <SelectField name="pricing" label="Mod de tarifare" options={["unannounced","free","indicative","on_request"]} labels={statusLabels} value={string(data.pricing)??"unannounced"}/>
      {input({price:typeof (data.indicativePrice as {amountMinor?:number}|undefined)?.amountMinor==="number"?(data.indicativePrice as {amountMinor:number}).amountMinor/100:undefined},"price","Preț orientativ")}
      {input(data.indicativePrice as Record<string,unknown> ?? {},"currency","Monedă (ISO)")}
      {textarea(data,"eligibility","Eligibilitate")}{textarea(data,"safety","Condiții de siguranță")}{textarea(data,"cancellation","Condiții de anulare")}
      {textarea(data,"schedule","Program")}{textarea(data,"meetingInstructions","Instrucțiuni de întâlnire")}</>),
    asocieri:<>{kind==="experience"&&grid(<><CataloguePicker kind="adventureOrganiser" combobox required={false}
      name="organiserId" label="Organizator principal" selected={record?.organiserId?{id:record.organiserId,label:record.organiser??"Organizator"}:undefined}/>
      {[...(record?.supportingOrganisers ?? []),""].map((id,index)=><CataloguePicker key={id||index} combobox required={false}
        kind="adventureOrganiser" name="supportingOrganiser" label="Organizator de sprijin"
        selected={id?{id,label:organisers.find(item=>item.id===id)?.name??"Organizator asociat"}:undefined}/>)}</>)}
      {(["destination","route","related"] as const).filter(role=>role==="related"||kind==="experience"||(kind==="route"&&role==="destination")).map(role=>
        <div key={role} className="adventure-fields">
          {record?.links.filter(link=>link.role===role).map(link=><CataloguePicker key={link.id} combobox required={false}
            kind={{destination:"adventureDestination",route:"adventureRoute",experience:"adventureExperience"}[link.kind] as
              "adventureDestination"|"adventureRoute"|"adventureExperience"} name={"link-"+role} scope={record.id}
            label={role==="related"?"Conținut asociat":role==="route"?"Traseu asociat":"Destinație asociată"} selected={{id:link.id,label:link.title}}/>)}
          {(role==="related"?["destination","route","experience"] as const:[role]).map(target=><CataloguePicker key={target} combobox required={false}
            kind={({destination:"adventureDestination",route:"adventureRoute",experience:"adventureExperience"} as const)[target]}
            name={"link-"+role} scope={record?.id} label={{destination:"Adaugă o destinație",route:"Adaugă un traseu",experience:"Adaugă o experiență"}[target]}/>)}
        </div>)}
      <GuideFields guides={record?.guides??[]} max={25}/>
      {record?.linkedFrom.map(link=><p key={link.id}><ActionLink href={pathForRecord(link.kind,link.id)}>{link.title}</ActionLink></p>)}</>,
    publicare:grid(<>{input({seoTitle:record?.seoTitle},"seoTitle","Titlu SEO")}{input({seoDescription:record?.seoDescription},"seoDescription","Descriere SEO")}</>),
  };
  if (!record) return <MutationForm className="editor-form" action={mutate.bind(null,"record",path,undefined)} title="Creează fișa" heading={false} cancelHref={path}>
    <input type="hidden" name="kind" value={kind}/>{groups.general}
  </MutationForm>;
  const selected = tabs.some(([id])=>id===tab)?tab:"general";
  return <div className="editor-stack" data-tab={selected}>
    <EditorTabs tabs={Object.fromEntries(tabs)} base={path+"/"+record.id} active={selected}/>
    {groups[selected] && canManage && <MutationForm className="editor-form" action={mutate.bind(null,"record",path,record.id)} title="Salvează modificările" heading={false} cancelHref={path}>
      <input type="hidden" name="kind" value={kind}/>{revision(record.revision)}
      {Object.entries(groups).filter(([name])=>tabs.some(([id])=>id===name)).map(([name,fields])=>
        <div key={name} hidden={name!==selected}><fieldset disabled={!canManage}>{name==="general"?fields:<EditorCard title={Object.fromEntries(tabs)[name]}>{fields}</EditorCard>}</fieldset></div>)}
    </MutationForm>}
    {groups[selected] && !canManage && <div className="summary-card"><fieldset disabled>{groups[selected]}</fieldset></div>}
    {selected==="gpx"&&<Gpx record={record} path={path} canManage={canManage} canPublish={canPublish}/>}
    {selected==="acces"&&<Access record={record} path={path} canPublish={canPublish}/>}
    {selected==="publicare"&&<Publication record={record} path={path} canPublish={canPublish}/>}
    {selected==="media"&&<Media record={record} path={path} canManage={canManage} canPublish={canPublish}/>}
    {selected==="recomandari"&&<Recommendations record={record} path={path} canManage={canManage}/>}
    {selected==="previzualizare"&&<RecordPreview record={record}/>}
    {selected==="sesiuni"&&<div className="adventure-actions"><ActionLink href={"/operatiuni/adventure-calendar?experienceId="+record.id}>Vezi sesiunile</ActionLink>
      {canManage&&<ActionLink primary href={"/operatiuni/adventure-calendar/nou?experienceId="+record.id}>Adaugă o sesiune</ActionLink>}</div>}
    {selected==="istoric"&&<div className="summary-card">
      {record.history.length ? <ValueList fields={record.history.map(item=>[RomanianDate(item.at),item.actor+" · "+item.action])}/>:
        <Feedback title="Istoric indisponibil">Nu există încă evenimente de audit pentru această fișă.</Feedback>}
    </div>}
  </div>;
}

function RecordPreview({record}:{record:AdventureRecord}) {
  const origin=process.env.ESTBIKE_SITE_BASE_URL;
  const sections={destination:"destinatii",route:"trasee",experience:"experiente"};
  const href=origin&&record.publication==="published"?new URL("/adventure-hub/"+sections[record.kind]+"/"+record.slug,origin).href:undefined;
  return <article className="summary-card adventure-stack">
    <SectionHeader title={record.title} actions={href?<ActionLink href={href}>Deschide pagina publică</ActionLink>:undefined}/>
    {record.hero&&<div className="adventure-thumbnail" role={record.hero.alt?"img":undefined}
      aria-label={record.hero.alt??undefined} style={{height:"clamp(140px, 25vw, 300px)",width:"100%",
        backgroundImage:`url(${JSON.stringify(adventureAsset(record.hero.reference,record.hero.id))})`}}/>}
    <p>{record.summary}</p>
    {record.kind==="experience"&&Array.isArray(record.details.itinerary)&&record.details.itinerary.map((day,i)=>
      <section key={i}><h3>Ziua {i+1} · {day.title}</h3><p>{day.description}</p>
        <p>{day.stages?.map((stage:{title:string})=>stage.title).join(" → ")}</p><p>{day.accommodation}</p></section>)}
    {record.blocks.map((block,index)=><section key={index}><h3>{block.heading}</h3>
      <p style={{whiteSpace:"pre-wrap"}}>{block.text}</p></section>)}
  </article>;
}

export function Publication({record,path,canPublish}: Pick<EditorProps,"path"|"canPublish"> & {record:AdventureRecord}) {
  const transitions = {draft:["review","archived"],review:["draft","published","archived"],published:["review","archived"],archived:["draft"]} as const;
  return <><div className="summary-card"><SectionHeader title="Pregătire pentru publicare"/>
    {record.issues.length?<ul>{record.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>:<p>Toate verificările automate sunt îndeplinite.</p>}</div>
    {canPublish&&<MutationForm action={mutate.bind(null,"publish",path,record.id)} title="Actualizează starea" heading={false}>
      {revision(record.revision)}<SelectField name="publication" label="Schimbă starea editorială" options={transitions[record.publication]} labels={publicationLabels}/>
    </MutationForm>}</>;
}

function Gpx({record,path,canManage,canPublish}: EditorProps & {record:AdventureRecord}) {
  const current = record.versions[0];
  return <><div className="summary-card"><SectionHeader title="Geometria versiunii curente"/>
    {current?.geometry?<AdventureTrack segments={current.geometry.coordinates} label="Geometria înregistrată în fișierul GPX" colour="#e13b2d"/>:
      <p>Încarcă un fișier GPX pentru a vedea geometria traseului.</p>}
    {record.versions.map(version=><p key={version.id}>Versiunea {version.version} · {version.source} · {version.approvedAt?"Aprobată":"În evaluare"}
      {version.mediaId&&<> · <a href={"/adventure-media/"+version.mediaId}>Descarcă GPX</a></>}</p>)}
  </div>{current&&!current.approvedAt&&canPublish&&<MutationForm action={mutate.bind(null,"approve",path,record.id)} title="Aprobă versiunea curentă" heading={false}>
    <input type="hidden" name="version" value={current.id}/>
  </MutationForm>}
  {canManage&&<MutationForm action={mutate.bind(null,"gpx",path,record.id)} title="Încarcă GPX" heading="Versiune GPX nouă">
    {revision(record.revision)}{grid(<><Field name="source" label="Sursa fișierului"/><label>Fișier GPX<input type="file" name="file" accept=".gpx,application/gpx+xml" required/></label></>)}
  </MutationForm>}</>;
}

function Access({record,path,canPublish}: Pick<EditorProps,"path"|"canPublish"> & {record:AdventureRecord}) {
  const version = record.versionId;
  const authority = record.accessAuthority;
  return <><div className="summary-card"><SectionHeader title="Acces și verificare"/>
    <ValueList fields={[["Acces",statusLabels[(record.access??"unknown") as keyof typeof statusLabels]],["Verificare",statusLabels[(record.verification??"pending") as keyof typeof statusLabels]]]}/>
    {record.verifications.map(item=><p key={item.id}>{statusLabels[item.result as keyof typeof statusLabels]} · {item.source_name} · Expiră {RomanianDate(item.valid_until)}
      {item.confirmed_at&&<> · Răspuns din <time dateTime={item.confirmed_at}>{new Intl.DateTimeFormat("ro-RO",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(item.confirmed_at))}</time></>}
      {item.authority_contact&&<> · {item.authority_contact}</>}{item.segment_reference&&<> · {item.segment_reference}</>}
      {item.public_conditions&&<> · {item.public_conditions}</>}
      {(item.route_version_id!==version||(item.route_revision!==null&&item.route_revision!==record.revision))?" · Versiune anterioară":""}{item.source_url&&<> · <a href={item.source_url}>Sursă</a></>}
      {item.reference&&<> · {item.reference}</>}{item.notes&&<> · {item.notes}</>}{item.withdrawn_at&&<> · Retrasă: {item.withdrawal_reason}</>}</p>)}
    {record.restrictions.map(item=><p key={item.id}>{item.description} · {item.source_reference}{item.route_version_id!==version?" · Versiune anterioară":""}</p>)}
  </div>
  {authority&&<div className="summary-card"><SectionHeader title="Contact public pentru verificarea accesului"/>
    <ValueList fields={[["Instituție",authority.institution],["Telefon",authority.phone],["Site oficial",authority.website]]}/>
  </div>}
  {canPublish&&<MutationForm action={mutate.bind(null,"access-authority",path,record.id)}
    heading="Contactul autorității" title="Salvează contactul">
    {grid(<><Field name="institution" label="Instituție" value={authority?.institution} max={200}/>
      <Field name="phone" label="Telefon instituțional" type="tel" value={authority?.phone} max={30}/>
      <Field name="website" label="Site oficial (HTTPS)" type="url" value={authority?.website} max={2048}/></>)}
  </MutationForm>}
  {canPublish&&authority&&<MutationForm action={mutate.bind(null,"access-authority",path,record.id)}
    heading={false} title="Elimină contactul" confirmation="Elimini datele de contact afișate pe fișa publică?">
    <input type="hidden" name="removeAuthority" value="true"/>
  </MutationForm>}
  {canPublish&&record.verifications.some(item=>!item.withdrawn_at)&&<MutationForm action={mutate.bind(null,"withdraw",path,record.id)}
    heading="Retrage o dovadă" title="Retrage dovada" confirmation="Retragi această dovadă din evaluarea accesului?">
    {grid(<><Options name="verification" label="Dovadă" required items={record.verifications.filter(item=>!item.withdrawn_at).map(item=>({
      id:item.id,name:item.source_name+" · "+item.result+" · "+RomanianDate(item.valid_until),
    }))}/><TextField name="reason" label="Motivul retragerii"/></>)}
  </MutationForm>}
  {canPublish&&(version||record.details.activity)&&
    <MutationForm action={mutate.bind(null,"evidence",path,record.id)} title="Înregistrează verificarea" heading="Dovadă de acces">
      {version ? <input type="hidden" name="version" value={version}/> : revision(record.revision)}
      {grid(<><SelectField name="result" label="Rezultat" options={["permitted","restricted","prohibited","unknown"]} labels={statusLabels}/>
      <Field name="type" label="Tip de verificare"/><Field name="sourceName" label="Instituția care a răspuns" value={authority?.institution}/>
      <Field name="confirmedAt" label="Data răspunsului" type="date"/>
      <Field name="authorityContact" label="Persoana sau funcția (intern)" max={200} optional/>
      <Field name="segmentReference" label="Tronson (lasă liber pentru întregul traseu)" max={200} optional/>
      <Field name="publicConditions" label="Condiții de acces afișate public" max={200} optional/>
      <Field name="sourceUrl" label="Adresă HTTPS a sursei" optional/><Field name="reference" label="Referință documentară" optional/>
      <Options name="evidenceMediaId" label="Document din galerie" items={record.media.filter(m=>m.role==="evidence").map(m=>({id:m.id,name:m.caption??m.provenance}))}/>
      <Field name="validUntil" label="Expiră la (ISO 8601 cu fus orar)"/><TextField name="notes" label="Notițe" optional/></>)}
    </MutationForm>}
  {version&&canPublish&&<MutationForm action={mutate.bind(null,"restriction",path,record.id)} title="Adaugă restricția" heading="Restricție">
      <input type="hidden" name="version" value={version}/>
      {grid(<><SelectField name="restriction" label="Tip" options={["motorised","protected","private","seasonal","temporary","permit","activity"]}
        labels={{motorised:"Acces motorizat",protected:"Arie protejată",private:"Proprietate privată",seasonal:"Sezonieră",temporary:"Temporară",permit:"Permis",activity:"Activitate"}}/>
      <Field name="activity" label="Activitate" optional/><Field name="segment" label="Segment" optional/>
      <Field name="from" label="Început (ISO 8601 cu fus orar)" optional/><Field name="until" label="Sfârșit (ISO 8601 cu fus orar)" optional/>
      <Field name="recurringRule" label="Regulă sezonieră" optional/><Field name="source" label="Sursă"/>
      <TextField name="description" label="Descriere"/></>)}
    </MutationForm>}
  </>;
}

export function Media({record,path,canManage,canPublish}: Pick<EditorProps,"path"|"canManage"|"canPublish"> & {record:AdventureRecord}) {
  const studio=record.kind==="experience";
  const cancelHref=path+"/"+record.id+"?tab=media";
  const upload=canManage&&<MutationForm cancelHref={cancelHref} action={mutate.bind(null,"media",path,record.id)} title="Asociază materialul" heading={false}>      {grid(<><SelectField name="role" label="Rol" options={["hero","gallery","video","evidence"]} labels={{hero:"Imagine principală",gallery:"Galerie",video:"Video",evidence:"Dovadă"}}/>
        <Field name="reference" label="Referință HTTPS" optional/><label>Fișier local<input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf"/></label>
        <Field name="caption" label="Legendă" optional/><Field name="alt" label="Text alternativ" optional/><Field name="credit" label="Credit" optional/>
        <Field name="licenseUrl" label="Licență (adresă HTTPS)" type="url" optional/>
        <Field name="provenance" label="Proveniență"/><Field name="position" label="Ordine" type="number" optional/>
        <SelectField name="rights" label="Drepturi de utilizare" options={["pending","cleared","restricted"]} value="pending"
          labels={{pending:"În evaluare",cleared:"Confirmate",restricted:"Restricționate"}}/>{check("illustrative","Imagine ilustrativă")}</>)}
    </MutationForm>;
  return <>{canManage&&<details className="editor-card"><summary>Adaugă material</summary>
    <p>Fișier JPEG, PNG sau WebP de maximum 67 KB ori adresă HTTPS. PDF doar pentru dovezi.{studio&&" Pentru descriere, echipament și zile alege o imagine din galerie în Itinerar."}</p>{upload}</details>}
    <div className="editor-gallery"><SectionHeader title="Materiale asociate"/>
    {record.media.length?record.media.map(item=><div className="editor-card" key={item.id}>
      {!studio&&["hero","gallery"].includes(item.role)&&<DashboardThumbnail src={adventureAsset(item.reference,item.id)}/>}
      {studio&&<>{["hero","gallery"].includes(item.role)&&<DashboardThumbnail src={adventureAsset(item.reference,item.id)}/>}
        <strong>{{hero:"Copertă",gallery:"Galerie",video:"Video",evidence:"Dovadă"}[item.role]??item.role} · Ordine {item.position??"—"}</strong></>}
      <p><a href={adventureAsset(item.reference,item.id)}>
      {item.caption??item.alt??item.provenance}</a> · {({cleared:"Drepturi confirmate",pending:"Drepturi în evaluare",restricted:"Utilizare restricționată"} as Record<string,string>)[item.rights]}
      {item.role==="hero"?" · Imagine principală":""}{item.illustrative?" · Ilustrație":""}{item.detached?" · Ascuns în WEB":""}</p>
      {canPublish&&<details><summary>Editează drepturile și metadatele</summary>
        <MutationForm cancelHref={cancelHref} action={mutate.bind(null,"media-edit",path,record.id)} title="Salvează materialul" heading={false}>
          <input type="hidden" name="asset" value={item.id}/>
          {grid(<><SelectField name="rights" label="Drepturi de utilizare" options={["pending","cleared","restricted"]} value={item.rights}
            labels={{pending:"În evaluare",cleared:"Confirmate",restricted:"Restricționate"}}/>
          <Field name="caption" label="Legendă" value={item.caption??undefined} optional/><Field name="alt" label="Text alternativ" value={item.alt??undefined} optional/>
          <Field name="credit" label="Credit" value={item.credit??undefined} optional/>
          <Field name="licenseUrl" label="Licență (adresă HTTPS)" value={item.licenseUrl??undefined} type="url" optional/>
          {studio&&<><Field name="provenance" label="Proveniență" value={item.provenance}/>{item.role!=="evidence"&&<>
            <input type="hidden" name="editIllustration" value="1"/>{check("illustrative","Imagine ilustrativă",item.illustrative)}</>}</>}
          {(studio||record.kind==="destination")&&<Field name="position" label="Ordine" value={item.position?.toString()} type="number" optional/>}
          {item.role==="gallery"&&!item.detached&&check("makeHero","Folosește ca imagine principală")}</>)}
        </MutationForm></details>}
      {(studio||record.kind==="destination")&&canPublish&&["hero","gallery","video"].includes(item.role)&&
        <MutationForm action={mutate.bind(null,"media-visibility",path,record.id)} heading={false}
          title={item.detached?"Reactivează materialul":"Ascunde materialul"}
          confirmation={item.detached?"Reactivezi acest material în fișă?":"Ascunzi acest material din fișă?"}>
          <input type="hidden" name="asset" value={item.id}/>{!item.detached&&<input type="hidden" name="detach" value="1"/>}
        </MutationForm>}
      </div>):<p>Adaugă o imagine, o referință video sau o dovadă documentară.</p>}</div>
    </>;
}

export function Recommendations({record,path,canManage}: Pick<EditorProps,"path"|"canManage"> & {record:AdventureRecord}) {
  const roles={required:"Obligatoriu",recommended:"Recomandat",optional:"Opțional",vehicle:"Vehicul",service:"Pregătire în service"};
  const studio=record.kind==="experience";
  const cancelHref=path+"/"+record.id+"?tab=recomandari";
  return <><div className="summary-card"><SectionHeader title="Recomandări editoriale"/>
    {record.recommendations.map(item=>studio?<article className="editor-recommend" key={item.id}>
      <DashboardThumbnail src={item.demoProduct?.image?"/assets/"+item.demoProduct.image:undefined}/>
      <div><strong>{item.title} {item.variant??item.configuration}</strong><p>{roles[item.role as keyof typeof roles]} · {item.notes}</p></div>
      {canManage&&<details><summary>Editează</summary>
        <MutationForm action={mutate.bind(null,"recommendation",path,record.id)} cancelHref={cancelHref} title="Salvează" heading={false}>
          <input type="hidden" name="recommendation" value={item.id}/>
          <SelectField name="role" label="Rol" options={Object.keys(roles)} value={item.role} labels={roles}/>
          <TextField name="notes" label="Context editorial" max={12000} value={item.notes??undefined} optional/>
        </MutationForm>
        <MutationForm action={mutate.bind(null,"recommendation",path,record.id)} title="Elimină asocierea" confirmation="Elimini numai recomandarea din această fișă?" heading={false}>
          <input type="hidden" name="recommendation" value={item.id}/><input type="hidden" name="remove" value="1"/>
        </MutationForm></details>}
    </article>:<p key={item.id}>{item.title} · {roles[item.role as keyof typeof roles]}{item.notes?" · "+item.notes:""}</p>)}
    {!record.recommendations.length&&<p>Adaugă o referință din catalog.</p>}</div>
    {canManage&&<MutationForm cancelHref={cancelHref} action={mutate.bind(null,"recommendation",path,record.id)} title="Adaugă recomandarea" heading={false}>
      {grid(<><SelectField name="role" label="Rol" options={["required","recommended","optional","vehicle","service"]} labels={roles}/>
        <RecommendationTarget/><TextField name="notes" label="Context editorial" optional/></>)}
    </MutationForm>}</>;
}

export function OrganiserEditor({record,path,canManage,canPublish}:EditorProps & {record?:AdventureOrganiser}) {
  if ((!record&&!canManage)||(record&&(!canManage||!canPublish))) return <Feedback title="Acces restricționat">{record?.name}</Feedback>;
  const profile=record?.profile??{};
  return <MutationForm action={mutate.bind(null,"organiser",path,record?.id)} title={record?"Salvează organizatorul":"Creează organizatorul"}
    heading={record?.name??false} cancelHref={path}>
    {revision(record?.revision)}
    {grid(<><Field name="name" label="Denumire" value={record?.name}/>
      <SelectField name="kind" label="Tip" options={["estbike","guide","club","provider"]} value={record?.kind}
        labels={{estbike:"EST BIKE",guide:"Ghid",club:"Club",provider:"Furnizor de activități"}}/>
      <Field name="partnerId" label="ID partener existent" value={record?.partnerId??undefined} optional/>
      {input(profile,"website","Site web")}{input(profile,"publicContact","Contact public")}{input(profile,"internalContact","Contact intern")}
      {textarea(profile,"description","Descriere")}{textarea(profile,"notes","Notițe interne")}
      {canPublish&&check("verified","Organizator verificat",record?.verified)}
      <SelectField name="relationship" label="Relație" options={canPublish?["prospective","active","inactive"]:["prospective"]}
        value={record?.relationship??"prospective"} labels={statusLabels}/></>)}
    {record?.experiences.map(item=><p key={item.id}><ActionLink href={pathForRecord("experience",item.id)}>{item.title}</ActionLink></p>)}
  </MutationForm>;
}

export function SessionEditor({record,path,canManage,experience,locations}:Pick<EditorProps,"path"|"canManage"> & {
  record?:AdventureSession; experience?:Option; locations:Option[];
}) {
  if (!canManage) return null;
  return <MutationForm action={mutate.bind(null,"session",path,record?.id)} title={record?"Salvează sesiunea":"Creează sesiunea"} heading={false} cancelHref={path}>
    {revision(record?.revision)}
    {grid(<>{record?<input type="hidden" name="experienceId" value={record.experience_id}/>:
      <CataloguePicker kind="adventureExperience" combobox name="experienceId" label="Experiență"
        selected={experience?{id:experience.id,label:experience.name}:undefined}/>}
      <CataloguePicker kind="adventureOrganiser" combobox required={false} name="organiserId" label="Organizator al sesiunii"
        selected={record?.organiser_id?{id:record.organiser_id,label:record.organiser??"Organizator"}:undefined}/>
      <Options name="locationId" label="Locație" items={locations} value={record?.location_id??undefined}/>
      <Field name="meetingPoint" label="Punct de întâlnire" value={record?.meeting_point??undefined} optional/>
      <Field name="startsAt" label="Început (ISO 8601 cu fus orar)" value={record?.starts_at}/>
      <Field name="endsAt" label="Sfârșit (ISO 8601 cu fus orar)" value={record?.ends_at}/>
      <Field name="timezone" label="Fus orar" value={record?.timezone??"Europe/Bucharest"}/>
      <Field name="capacity" label="Capacitate" type="number" value={string(record?.capacity)}/>
      <Field name="minimumParticipants" label="Participanți minim" type="number" value={string(record?.minimum_participants)} optional/>
      <Field name="opensAt" label="Deschide înscrierile (ISO 8601)" value={record?.opens_at??undefined} optional/>
      <Field name="closesAt" label="Închide înscrierile (ISO 8601)" value={record?.closes_at??undefined} optional/>
      <Field name="price" label="Preț" value={record?.price_minor==null?undefined:String(record.price_minor/100)} optional/>
      <Field name="currency" label="Monedă (ISO)" value={record?.currency??undefined} optional/>
      <SelectField name="status" label="Stare" options={record?["scheduled","open","postponed","cancelled","completed"]:["scheduled","open"]}
        labels={statusLabels} value={record?.status??"scheduled"}/>
      <TextField name="cancellationReason" label="Motiv anulare" value={record?.cancellation_reason??undefined} optional/></>)}
  </MutationForm>;
}
