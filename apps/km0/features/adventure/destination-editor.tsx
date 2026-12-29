import { EditorTabs, EditorCard } from "../../components/entity-editor";
import type { ReactNode } from "react";
import { ActionLink } from "../../components/actions";
import { Feedback, SectionHeader, ValueList } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field, TextField } from "../../components/operations";
import { mutate } from "./actions";
import { universeLabels, type AdventureRecord } from "./config";
import { verificationLabels, type DestinationDetails } from "./destination-contract";
import {
  DestinationActivities, DestinationFeatureMedia, DestinationGeography, DestinationLinks, DestinationPreparation, DestinationStory, DestinationVerification,
} from "./destination-fields";
import { Media, Publication, Recommendations, RomanianDate } from "./forms";

const tabs = {
  general:"Prezentare generală",editorial:"Poveste și repere",localizare:"Localizare și puncte de interes",pregatire:"Pregătirea vizitei",
  asocieri:"Asocieri",media:"Galerie media",recomandari:"Recomandări",previzualizare:"Previzualizare",surse:"Surse și verificare",
  notificari:"Notificări",publicare:"SEO și publicare",istoric:"Istoric și audit",
} as const;

function DestinationBase({record,details,canManage}:{record?:AdventureRecord;details:DestinationDetails;canManage:boolean}) {
  return <div className="place-overview">
    <EditorCard title="Identitatea destinației">
    <div className="adventure-fields">
      <Field name="title" label="Denumire" value={record?.title} max={200}/>
      <Field name="slug" label="Adresă URL" value={record?.slug} max={200}/>
      <Field name="subtitle" label="Subtitlu" value={typeof record?.details.subtitle==="string"?record.details.subtitle:undefined} max={200} optional/>
    </div>
    <TextField name="summary" label="Descriere scurtă" value={record?.summary} max={12000}/>
    </EditorCard>
    <EditorCard title="Încadrare">
      <Field name="recommendedSeason" label="Sezon recomandat pentru vizită" value={details.recommendedSeason} max={200} optional/>
      <label className="adventure-check"><input type="checkbox" name="featured" defaultChecked={record?.featured}/>Conținut recomandat</label>

    <fieldset className="adventure-choices"><legend>Universuri</legend>
      {Object.entries(universeLabels).map(([id,label])=><label key={id} className="adventure-check">
        <input type="checkbox" name="universe" value={id} defaultChecked={record?.universes.includes(id as AdventureRecord["universes"][number])}/>{label}
      </label>)}
    </fieldset>
    </EditorCard>
    <DestinationActivities details={details} disciplines={record?.disciplines??[]} editable={canManage}/>
  </div>;
}

function DestinationRelations({record,canManage}:{record:AdventureRecord;canManage:boolean}) {
  const linked=(kind:"route"|"experience")=>record.linkedFrom.filter(link=>link.role==="destination"&&link.kind===kind&&!link.isDemo);
  return <div className="place-relations">
    <DestinationLinks name="routeId" title="Trasee asociate" add="Adaugă un traseu" kind="adventureCanonicalRoute" items={linked("route")} max={100} editable={canManage}/>
    <DestinationLinks name="experienceId" title="Experiențe asociate" add="Adaugă o experiență" kind="adventureCanonicalExperience" items={linked("experience")} max={100} editable={canManage}/>
    <DestinationLinks name="collectionId" title="Colecții Adventure 365" add="Adaugă o colecție" kind="adventureCollection" items={record.collections??[]} max={20} editable={canManage}/>
    <DestinationLinks name="guideId" title="Articole publicate" add="Adaugă un articol" kind="adventureArticle" items={record.guides} max={25} editable={canManage}/>
    <DestinationLinks name="relatedDestinationId" title="Destinații asociate" add="Adaugă o destinație" kind="adventureDestination" scope={record.id}
      items={record.links.filter(link=>link.role==="related"&&link.kind==="destination")} max={100} editable={canManage}/>
  </div>;
}

export function DestinationEditor({record,path,tab,canManage,canPublish,canReadEnquiries,viewport}:{
  record?:AdventureRecord;path:string;tab:string;canManage:boolean;canPublish:boolean;canReadEnquiries:boolean;viewport?:string;
}) {
  const details=(record?.details??{}) as DestinationDetails;
  const general=<DestinationBase record={record} details={details} canManage={canManage}/>;
  if (!record) return canManage ? <MutationForm className="editor-form" action={mutate.bind(null,"record",path,undefined)} title="Creează fișa" heading={false} cancelHref={path}>
    <input type="hidden" name="kind" value="destination"/><input type="hidden" name="destinationTab" value="general"/>{general}
  </MutationForm> : <Feedback title="Acces restricționat">Ai nevoie de dreptul de administrare pentru a crea o destinație.</Feedback>;

  const selected=Object.hasOwn(tabs,tab)?tab as keyof typeof tabs:"general";
  const detailPath=path+"/"+record.id;
  const groups:Partial<Record<keyof typeof tabs,ReactNode>> = {
    general,
    editorial:<DestinationStory details={details} blocks={record.blocks} media={record.media} editable={canManage}/>,
    localizare:<DestinationGeography details={details} media={record.media} editable={canManage}/>,
    pregatire:<DestinationPreparation details={details}/>,
    asocieri:<DestinationRelations record={record} canManage={canManage}/>,
    media:<DestinationFeatureMedia details={details} media={record.media}/>,
    surse:<DestinationVerification details={details} editable={canManage}/>,
    notificari:<label className="adventure-check"><input type="checkbox" name="notificationEnabled" defaultChecked={details.notificationEnabled}/>
      Activează înscrierile pentru noutăți despre experiențele din destinație</label>,
    publicare:<div className="adventure-fields">
      <Field name="seoTitle" label="Titlu SEO" value={record.seoTitle??undefined} max={200} optional/>
      <Field name="seoDescription" label="Descriere SEO" value={record.seoDescription??undefined} max={200} optional/>
    </div>,
  };
  const fields=groups[selected];
  return <div className="editor-stack" data-tab={selected}>
    <EditorTabs tabs={tabs} base={path+"/"+record.id} active={selected}/>
    {selected==="media"&&<Media record={record} path={path} canManage={canManage} canPublish={canPublish}/>}
    {selected==="notificari"&&canReadEnquiries&&<section className="summary-card">
      <SectionHeader title="Înscrieri pentru destinație" actions={
        <ActionLink href={`/operatiuni/adventure-solicitari?destinationId=${record.id}`}>Vezi înscrierile</ActionLink>
      }/>
    </section>}
    {fields&&(canManage?<MutationForm className="editor-form" action={mutate.bind(null,"record",path,record.id)} title="Salvează modificările"
      heading={false} cancelHref={path}>
      <input type="hidden" name="kind" value="destination"/>
      <input type="hidden" name="destinationTab" value={selected}/>
      <input type="hidden" name="revision" value={record.revision}/>
      <div key={record.revision} className="adventure-destination-fields">{selected==="general"||selected==="asocieri"?fields:
        <EditorCard title={selected==="media"?"Prezentare media":tabs[selected]}>{fields}</EditorCard>}</div>
    </MutationForm>:<div className="summary-card"><fieldset disabled>{fields}</fieldset></div>)}
    {selected==="recomandari"&&<Recommendations record={record} path={path} canManage={canManage}/>}
    {selected==="previzualizare"&&<DestinationPreview record={record} path={detailPath} viewport={viewport}/>}
    {selected==="publicare"&&<Publication record={record} path={path} canPublish={canPublish}/>}
    {selected==="surse"&&!!record.destinationVerifications?.length&&<section className="summary-card">
      <SectionHeader title="Istoricul verificărilor"/>
      <ValueList fields={record.destinationVerifications.map(item=>[
        `${RomanianDate(item.recordedAt)} · Revizia ${item.revision}`,
        [item.status?verificationLabels[item.status]:"Retrasă",item.verifiedOn,item.actor,item.notes].filter(Boolean).join(" · "),
      ])}/>
    </section>}
    {selected==="istoric"&&<div className="summary-card">
      {record.history.length?<ValueList fields={record.history.map(item=>[RomanianDate(item.at),item.actor+" · "+item.action])}/>:
        <Feedback title="Istoric indisponibil">Nu există încă evenimente de audit pentru această destinație.</Feedback>}
    </div>}
  </div>;
}

function DestinationPreview({record,path,viewport}:{record:AdventureRecord;path:string;viewport?:string}) {
  const size=viewport==="tablet"||viewport==="mobile"?viewport:"desktop";
  const preview=`/destination-preview/${record.id}`;
  const origin=process.env.ESTBIKE_SITE_BASE_URL;
  return <section className="table-card adventure-destination-preview">
    <SectionHeader title="Previzualizare WEB" actions={<div className="adventure-actions">
      <a className="km0-action" href={preview} target="_blank" rel="noopener noreferrer">Ecran complet</a>
      {origin&&record.publication==="published"&&<ActionLink href={new URL(`/adventure-hub/destinatii/${record.slug}`,origin).href}>Deschide pagina publică</ActionLink>}
    </div>}/>
    <nav className="adventure-actions" aria-label="Dimensiunea previzualizării">
      {Object.entries({desktop:"Desktop",tablet:"Tabletă",mobile:"Telefon"}).map(([id,label])=>
        <a key={id} className="km0-action" aria-current={size===id?"page":undefined} href={`${path}?tab=previzualizare&viewport=${id}`}>{label}</a>)}
    </nav>
    <iframe className="edkm-preview" data-size={size} src={`${preview}?v=${record.revision}`} title={`Previzualizare WEB · ${record.title}`}/>
  </section>;
}
