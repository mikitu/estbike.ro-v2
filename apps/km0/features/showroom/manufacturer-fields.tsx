"use client";

import {ExperienceEditor} from "./experience-editor";
import { ExternalLink, Globe, Link2 } from "lucide-react";
import { useState,type ReactNode } from "react";
import { Field,TextField } from "../../components/operations";
import { keys,universeLabels,type Manufacturer } from "./model";

function websiteLink(value:string) {
  try {
    const url=new URL(value);
    if (url.protocol==="https:"&&!url.username&&!url.password) return url.href;
  } catch { return undefined; }
}

export function ManufacturerEditor({data}:{data:Manufacturer}) {
  const [site,setSite]=useState(data.website??"");
  const [description,setDescription]=useState(data.profile.description??"");
  const [slug,setSlug]=useState(data.slug);
  const validSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
  const href=websiteLink(site);
  const inherited=data.universes.filter(key=>!data.configuredUniverses.includes(key));
  return <div className="maker-fields">
    <label><span>Nume producător <b aria-hidden>*</b></span>
      <input name="name" required defaultValue={data.officialName} maxLength={120} pattern=".*\S.*" title="Introdu numele producătorului."/></label>
    <label><span>Identificator URL <b aria-hidden>*</b></span>
      <span className="maker-input"><input name="slug" maxLength={100} required readOnly={data.slugLocked||data.isDemo}
        value={slug} onChange={e=>setSlug(e.target.value)} pattern="[a-z0-9]+(-[a-z0-9]+)*"
        aria-invalid={!validSlug} aria-describedby={!validSlug?"slug-note":undefined}/>
        <Link2 size={16} aria-hidden/></span>
      {!validSlug&&<small role="alert" id="slug-note">Folosește litere mici fără diacritice, cifre și cratime între cuvinte.</small>}
    </label>
    <Field name="country" label="Țară / regiune" max={120} optional value={data.country??undefined}/>
    <fieldset className="maker-universes"><legend>Universuri asociate</legend>
      <div>{data.isDemo?<>{data.configuredUniverses.map(key=><input type="hidden" name="universes" key={key} value={key}/>)}
        {data.universes.length?data.universes.map(key=><span key={key}>{universeLabels[key]}</span>):"Nespecificate"}</>:
        keys(universeLabels).map(key=><label key={key}><input type="checkbox" name="universes" value={key}
          defaultChecked={data.configuredUniverses.includes(key)}/>{universeLabels[key]}</label>)}</div>
      {inherited.length>0&&<small>{data.isDemo&&inherited.length===data.universes.length?"Preluate din modelele asociate":"Din modelele asociate · "+inherited.map(k=>universeLabels[k]).join(" · ")}</small>}
    </fieldset>
    <div className="maker-site"><label htmlFor="maker-website">Website oficial (HTTPS)</label>
      <span className="maker-input"><Globe size={16} aria-hidden/>
        <input id="maker-website" type="url" name="website" maxLength={1500} placeholder="https://" value={site}
          aria-invalid={!!site&&!href} aria-describedby={site&&!href?"website-note":undefined}
          onChange={e=>{const value=e.target.value;setSite(value);e.target.setCustomValidity(value&&!websiteLink(value)?"Introdu o adresă HTTPS fără date de autentificare.":"");}}/>
        {href&&<a aria-label="Deschide website-ul oficial" href={href} target="_blank" rel="noreferrer"><ExternalLink size={16}/></a>}</span>
      {site&&!href&&<small role="alert" id="website-note">Introdu o adresă HTTPS fără date de autentificare.</small>}
    </div>
    <label className="maker-description">Descriere<textarea rows={4} name="description" maxLength={4000} value={description}
      onChange={e=>setDescription(e.target.value)}/><small>{description.length} / 4.000</small></label>
    <details><summary>Nume afișat și descriere extinsă</summary>
      <Field name="displayName" label="Nume afișat" value={data.profile.displayName??undefined} max={120} optional/>
      <TextField name="extendedDescription" label="Descriere extinsă" value={data.profile.extendedDescription??undefined} max={4000} optional/>
    </details>
    {!data.isDemo&&data.experienceOptions&&<ExperienceEditor data={data}/>}
  </div>;
}


// Each operation checks the same manufacturer revision. Do not discard a sibling form on redirect.
export function StudioWorkspace({children}:{children:ReactNode}) {
  return <div className="showroom-workspace entity-editor manufacturer-studio" onSubmitCapture={event=>{
    const dirty=event.currentTarget.querySelectorAll("form[data-dirty]");
    if(Array.from(dirty).some(form=>form!==event.target)&&
      !window.confirm("Ai modificări nesalvate în alt formular. Continui fără să le salvezi?")) {
      event.preventDefault();
      event.stopPropagation();
    }
  }}>{children}</div>;
}
