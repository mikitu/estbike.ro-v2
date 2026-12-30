"use client";
import Link from "next/link";
import {useState} from "react";
import {ArrowRight,Cog,Layers,Route,ChevronUp,SlidersHorizontal,ExternalLink} from "lucide-react";
import {vehicleModelPath} from "../../lib/vehicles/config";
import {Photo,ArrowLink} from "../visuals";
import type {BrandProps,RelatedModel} from "./brand-content";
import {ManufacturerEnquiry} from "./manufacturer-navigation";

export function TechnologyExplorer({brand,universe,models,content,illustration}:BrandProps){
  const list=content?.technologies??[];
  const [selected,select]=useState("");
  const item=list.find(t=>t.name===selected);
  const linked=new Map<string,RelatedModel[]>();
  for(const technology of item?[item]:list)for(const model of technology.models){
    const versions=linked.get(model.slug)??[];
    if(!versions.some(v=>v.year===model.year&&v.configuration===model.configuration))versions.push(model);
    linked.set(model.slug,versions);
  }
  return <section className="brand-section">
    <h2 className="vehicle-title">Tehnologii {brand.name}</h2>
    {content?.intro&&<p className="brand-summary">{content.intro}</p>}
    {!list.length&&<div className="brand-lead tech-empty"><div>
      <p>Momentan nu sunt publicate detalii despre tehnologiile {brand.name}. Consultă fișa modelului sau întreabă-ne despre configurația care te interesează.</p>
      <Link className="vehicle-button primary" href={models}>Explorează modelele <ArrowRight/></Link></div>
      <div className="brand-scene"><div className="brand-shot"><Photo file={content?.photo??illustration} sizes="60vw"/></div></div></div>}
    {!!list.length&&<div className="tech-grid">{list.map(t=>{
      const Icon=/cadru|material/i.test(t.category)?Layers:/integrare|cabl/i.test(t.category)?Route:/suspensie/i.test(t.category)?SlidersHorizontal:Cog;
      return <button key={t.name} type="button" className="brand-tile technology" data-focus={t.focus} aria-expanded={item===t}
        aria-controls={item===t?"tech-detail":undefined} onClick={()=>select(item===t?"":t.name)}>
        {t.photo&&<Photo file={t.photo} alt={t.alt} sizes="(max-width:760px) 100vw, 40vw"/>}
        <Icon/><strong>{t.name}</strong><span>{t.summary}</span><b>{item===t?<>Închide <ChevronUp/></>:<>Află mai multe <ArrowRight/></>}</b>
      </button>;
    })}</div>}
    {item&&<article className="tech-detail" id="tech-detail" aria-live="polite">
      <h3>{item.name} · {item.category}</h3><p>{item.explanation}</p>
      <div>{[["Cum funcționează",item.principle],["În practică",item.benefits],["Limite",item.limitations]].map(([title,text])=>
        <section key={title}><h4>{title}</h4><p>{text}</p></section>)}</div>
      {item.diagram&&<figure><div><Photo file={item.diagram} alt={item.caption} sizes="600px"/></div><figcaption>{item.caption}</figcaption></figure>}
      {item.models.map(m=><p key={m.slug+m.year+m.configuration}>{[m.name,m.year,m.configuration,m.condition].filter(Boolean).join(" · ")}</p>)}
      <button onClick={()=>select("")}>Vezi toate tehnologiile <ChevronUp/></button>
    </article>}
    {linked.size>0&&<><div className="brand-sub"><h3 className="vehicle-title">{item?"Modele cu "+item.name:"Modele care folosesc aceste tehnologii"}</h3><ArrowLink href={models}>Vezi toate modelele {brand.name}</ArrowLink></div>
      <div className="tech-models">{Array.from(linked,([slug,versions])=>{
        const model=versions[0];
        return <Link className="brand-tile" key={slug} prefetch={false} href={vehicleModelPath(brand.slug,slug)}>
          {model.photo&&<Photo file={model.photo} sizes="(max-width:760px) 90vw, 25vw"/>}
          <strong>{model.name}</strong><span>{[model.discipline,...new Set(versions.map(v=>[v.year,v.configuration].filter(Boolean).join(" · ")))].filter(Boolean).join(" · ")}</span><ArrowRight className="brand-go"/>
        </Link>;
      })}</div></>}
    <div className="tech-support">
      <div>{brand.logo&&<div><Photo file={brand.logo} sizes="200px"/></div>}<div><h3 className="vehicle-title">Informații tehnice</h3>
        {brand.officialWebsite?<a href={brand.officialWebsite} target="_blank" rel="noopener noreferrer">Site-ul producătorului <ExternalLink/></a>:<ArrowLink href={models}>Consultă gama {brand.name}</ArrowLink>}</div></div>
      <ManufacturerEnquiry brand={brand} universe={universe} topic="tehnologii" details={{technology:item?.name}}/>
    </div>
  </section>;
}
