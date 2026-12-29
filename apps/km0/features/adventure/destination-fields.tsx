"use client";

import { Minus, Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { Field, SelectField, TextField } from "../../components/operations";
import type { OptionKind } from "../../lib/catalogue-options";
import { universeLabels, type AdventureRecord } from "./config";
import { highlightLabels, preparationLabels, storyBlockLabels, verificationLabels, type DestinationDetails, type DestinationMedia } from "./destination-contract";
type Reference = { id:string; title:string };

export function Repeatable<T>({prefix,title,add,items,max,editable,children}:{
  prefix:string; title:string; add:string; items:readonly T[]; max:number; editable:boolean;
  children:(item:T|undefined, name:string)=>ReactNode;
}) {
  const next=useRef(items.length);
  const [entries,setEntries]=useState(() => items.map((item,index)=>({id:index,item:item as T|undefined})));
  return <div className="adventure-destination-list" role="group" aria-label={title}>
    <h3>{title}</h3>
    {!entries.length&&!editable&&<p>Nu există înregistrări.</p>}
    {entries.map(({id,item},index)=><div key={id} className="adventure-destination-entry">
      <input type="hidden" name={`${prefix}-row`} value={id}/>
      <div className="adventure-fields">{children(item,`${prefix}-${id}`)}</div>
      {editable&&<button type="button" className="km0-action" aria-label={`Elimină poziția ${index+1} din ${title.toLocaleLowerCase("ro")}`}
        onClick={event=>{setEntries(entries.filter(entry=>entry.id!==id));event.currentTarget.dispatchEvent(new Event("input",{bubbles:true}));}}>
        <Minus size={16} aria-hidden="true"/>Elimină</button>}
    </div>)}
    {editable&&entries.length<max&&<button type="button" className="km0-action" onClick={event=>{
      const id=next.current++;
      setEntries([...entries,{id,item:undefined}]);event.currentTarget.dispatchEvent(new Event("input",{bubbles:true}));
    }}><Plus size={16} aria-hidden="true"/>{add}</button>}
  </div>;
}

function NumberField({name,label,value,min,max,step="any"}:{name:string;label:string;value?:number;min:number;max:number;step?:string}) {
  return <label>{label}<input name={name} type="number" min={min} max={max} step={step} defaultValue={value}/></label>;
}

function MediaSelect({media,name,label,value,role="gallery"}:{media:DestinationMedia[];name:string;label:string;value?:string;role?:"gallery"|"video"}) {
  const entries=media.filter(item=>!item.detached&&(item.role===role||(role==="gallery"&&item.role==="hero")));
  return <label>{label}<select name={name} defaultValue={value??""} data-searchable-select>
    <option value="">Niciun material</option>
    {entries.map(item=><option key={item.id} value={item.id}>
      {item.caption??item.alt??item.provenance}{item.rights!=="cleared"?" · Drepturi neconfirmate":""}
    </option>)}
  </select></label>;
}

export function DestinationActivities({details,disciplines,editable}:{details:DestinationDetails;disciplines:AdventureRecord["disciplines"];editable:boolean}) {
  return <div className="adventure-destination-groups">
    <Repeatable<string> prefix="activity" title="Activități principale" add="Adaugă o activitate" items={details.activities??[]} max={12} editable={editable}>
      {(value,name)=><Field name={name} label="Denumirea activității" value={value} max={200}/>}
    </Repeatable>
    <Repeatable<string> prefix="season" title="Perioade potrivite" add="Adaugă o perioadă" items={details.seasons??[]} max={8} editable={editable}>
      {(value,name)=><Field name={name} label="Sezon sau perioadă" value={value} max={200}/>}
    </Repeatable>
    <Repeatable prefix="discipline" title="Discipline" add="Adaugă o disciplină" items={disciplines} max={40} editable={editable}>
      {(item,name)=><>
        <SelectField name={`${name}-universe`} label="Univers" options={Object.keys(universeLabels) as (keyof typeof universeLabels)[]}
          labels={universeLabels} value={item?.universe}/>
        <Field name={`${name}-name`} label="Denumirea disciplinei" value={item?.discipline} max={200}/>
      </>}
    </Repeatable>
  </div>;
}

export function DestinationGeography({details,media,editable}:{details:DestinationDetails;media:DestinationMedia[];editable:boolean}) {
  return <div className="adventure-destination-groups">
    <div className="adventure-fields">
      <Field name="countryCode" label="Cod țară ISO" value={details.countryCode} max={2} optional/>
      <Field name="county" label="Județ" value={details.county} max={200} optional/>
      <Field name="region" label="Regiune" value={details.region} max={200} optional/>
      <Field name="locality" label="Localitate" value={details.locality} max={200} optional/>
      <Field name="nationalPark" label="Parc național sau arie protejată" value={details.nationalPark} max={200} optional/>
      <Field name="geographyType" label="Tip de zonă" value={details.geographyType} max={200} optional/>
      <Field name="geographySource" label="Sursă geografică (HTTPS)" value={details.geographySource} type="url" optional/>
      <NumberField name="surfaceHectares" label="Suprafață de referință a lacului (ha)" value={details.surfaceHectares} min={1} max={10000000} step="1"/>
      <NumberField name="sortOrder" label="Ordine de afișare" value={details.sortOrder} min={0} max={1000000} step="1"/>
    </div>
    <fieldset className="adventure-location-group"><legend>Poziție și limite geografice</legend><div className="adventure-fields">
      <NumberField name="latitude" label="Latitudine" value={details.position?.latitude} min={-90} max={90}/>
      <NumberField name="longitude" label="Longitudine" value={details.position?.longitude} min={-180} max={180}/>
      <NumberField name="boundsWest" label="Limita vestică (longitudine)" value={details.bounds?.west} min={-180} max={180}/>
      <NumberField name="boundsSouth" label="Limita sudică (latitudine)" value={details.bounds?.south} min={-90} max={90}/>
      <NumberField name="boundsEast" label="Limita estică (longitudine)" value={details.bounds?.east} min={-180} max={180}/>
      <NumberField name="boundsNorth" label="Limita nordică (latitudine)" value={details.bounds?.north} min={-90} max={90}/>
    </div></fieldset>
    <fieldset className="adventure-location-group"><legend>Altitudine</legend><div className="adventure-fields">
      <Field name="settlementMeters" label="Altitudinea localității (m)" value={details.altitude?.settlementMeters?.toString()} type="number" optional/>
      <Field name="minimumMeters" label="Altitudinea regională minimă (m)" value={details.altitude?.minimumMeters?.toString()} type="number" optional/>
      <Field name="maximumMeters" label="Altitudinea regională maximă (m)" value={details.altitude?.maximumMeters?.toString()} type="number" optional/>
    </div></fieldset>
    <Repeatable prefix="point" title="Puncte de interes" add="Adaugă un punct de interes" items={details.points??[]} max={100} editable={editable}>
      {(item,name)=><>
        <Field name={`${name}-name`} label="Denumire" value={item?.name} max={200}/>
        <Field name={`${name}-slug`} label="Identificator în hartă" value={item?.slug} max={200} optional/>
        <TextField name={`${name}-description`} label="Descriere" value={item?.description} max={12000} optional/>
        <NumberField name={`${name}-latitude`} label="Latitudine" value={item?.position?.latitude} min={-90} max={90}/>
        <NumberField name={`${name}-longitude`} label="Longitudine" value={item?.position?.longitude} min={-180} max={180}/>
        <MediaSelect name={`${name}-mediaId`} label="Fotografie" value={item?.mediaId} media={media}/>
      </>}
    </Repeatable>
  </div>;
}

export function DestinationStory({details,media,editable,blocks}:{
  details:DestinationDetails;media:DestinationMedia[];editable:boolean;blocks:AdventureRecord["blocks"];
}) {
  return <div className="adventure-destination-groups">
    <TextField name="regionalStory" label="Povestea regiunii" value={details.regionalStory} max={12000} optional/>
    <Repeatable<string> prefix="regional-highlight" title="Reperele introducerii" add="Adaugă un reper" items={details.regionalHighlights??[]} max={12} editable={editable}>
      {(value,name)=><Field name={name} label="Reper" value={value} max={200}/>}
    </Repeatable>
    <Repeatable prefix="highlight" title="Natură și repere regionale" add="Adaugă un reper regional" items={details.highlights??[]} max={12} editable={editable}>
      {(item,name)=><>
        <SelectField name={`${name}-kind`} label="Tip de reper" options={Object.keys(highlightLabels) as (keyof typeof highlightLabels)[]} labels={highlightLabels} value={item?.kind}/>
        <Field name={`${name}-title`} label="Titlu" value={item?.title} max={200}/>
        <TextField name={`${name}-text`} label="Descriere și recomandări" value={item?.text} max={12000}/>
        <MediaSelect name={`${name}-mediaId`} label="Fotografie" value={item?.mediaId} media={media}/>
      </>}
    </Repeatable>
    <Repeatable prefix="editorial-block" title="Blocuri editoriale" add="Adaugă un bloc editorial" items={blocks} max={32} editable={editable}>
      {(item,name)=><>
        <SelectField name={`${name}-type`} label="Tip de bloc" options={Object.keys(storyBlockLabels) as (keyof typeof storyBlockLabels)[]}
          labels={storyBlockLabels} value={item?.type}/>
        <Field name={`${name}-heading`} label="Titlu" value={item?.heading} max={200} optional/>
        <TextField name={`${name}-text`} label="Conținut" value={item?.text} max={12000}/>
      </>}
    </Repeatable>
  </div>;
}

export function DestinationPreparation({details}:{details:DestinationDetails}) {
  return <div className="adventure-destination-groups">
    {Object.entries(preparationLabels).map(([kind,label])=>{
      const item=details.preparation?.find(entry=>entry.kind===kind);
      return <fieldset key={kind} className="adventure-location-group"><legend>{label}</legend><div className="adventure-fields">
        <Field name={`prep-${kind}-summary`} label="Rezumat" value={item?.summary} max={200} optional/>
        <TextField name={`prep-${kind}-text`} label="Detalii" value={item?.text} max={12000} optional/>
        <Field name={`prep-${kind}-url`} label="Sursă sau pagină de referință (HTTPS)" value={item?.url} type="url" optional/>
      </div></fieldset>;
    })}
  </div>;
}

export function DestinationVerification({details,editable}:{details:DestinationDetails;editable:boolean}) {
  return <div className="adventure-destination-groups">
    <div className="adventure-fields">
      <SelectField name="verificationStatus" label="Stare verificare" options={Object.keys(verificationLabels) as (keyof typeof verificationLabels)[]}
        labels={verificationLabels} value={details.verification?.status??"pending"}/>
      <Field name="verifiedOn" label="Data verificării" value={details.verification?.verifiedOn} type="date" optional/>
      <TextField name="verificationNotes" label="Observații interne" value={details.verification?.notes} optional max={12000}/>
    </div>
    <Repeatable prefix="source" title="Proveniență documentară" add="Adaugă o sursă" items={details.sources??[]} max={30} editable={editable}>
      {(item,name)=><>
        <Field name={`${name}-label`} label="Denumirea sursei" value={item?.label} max={200}/>
        <Field name={`${name}-url`} label="Adresă HTTPS" value={item?.url} type="url"/>
        <Field name={`${name}-verifiedOn`} label="Data consultării" value={item?.verifiedOn} type="date" optional/>
      </>}
    </Repeatable>
  </div>;
}

export function DestinationFeatureMedia({details,media}:{details:DestinationDetails;media:DestinationMedia[]}) {
  return <div className="adventure-fields">
    <NumberField name="heroFocalX" label="Punct focal orizontal al imaginii principale (%)" value={details.heroFocalPoint?.x} min={0} max={100}/>
    <NumberField name="heroFocalY" label="Punct focal vertical al imaginii principale (%)" value={details.heroFocalPoint?.y} min={0} max={100}/>
    <MediaSelect name="featuredMediaId" label="Fotografia din povestea regiunii" value={details.featuredMediaId} media={media}/>
    <MediaSelect name="videoMediaId" label="Clipul din povestea regiunii" value={details.videoMediaId} media={media} role="video"/>
  </div>;
}

export function DestinationLinks({name,title,add,items,max,editable,kind,scope}:{
  name:string; title:string; add:string; items:readonly Reference[]; max:number; editable:boolean; kind:OptionKind; scope?:string;
}) {
  return <Repeatable prefix={`${name}-selector`} title={title} add={add} items={items} max={max} editable={editable}>
    {item=><DestinationPicker item={item} kind={kind} name={name} title={title} scope={scope}/>}
  </Repeatable>;
}

function DestinationPicker({item,kind,name,title,scope}:{
  item:Reference|undefined;kind:OptionKind;name:string;title:string;scope?:string;
}) {
  const picker=useRef<HTMLDivElement>(null);
  return <div ref={picker}><CataloguePicker kind={kind} name={name} label={title} combobox scope={scope} required={false}
    selected={item?{id:item.id,label:item.title}:undefined} onSelection={()=>picker.current?.dispatchEvent(new Event("input",{bubbles:true}))}/></div>;
}
