"use client";
import {BrandResources} from "./brand-resources";
import Link from "next/link";
import {ArrowRight,Backpack,Bike,Car,Ship,Snowflake,Layers,Glasses,Package,Lightbulb,ShieldCheck,Headphones,Search,Settings,Hand} from "lucide-react";
import {shopCategories,categoryImages} from "../../lib/shop/catalogue-data";
import {kitHref} from "../../lib/kit/config";
import {Photo} from "../visuals";
import type {BrandProps,OemCatalogue} from "./brand-content";
import {ManufacturerEnquiry} from "./manufacturer-navigation";
import {useFinder} from "./finder-controls";

const hints=[[Settings,"Referința OEM","Indicii pentru identificare"],[Layers,"Configurația","Model, an și echipare"],[ShieldCheck,"Compatibilitate","Condiții de montaj"],[Headphones,"Întrebări","Informații înainte de comandă"]] as const;
const icons:Record<string,typeof Bike>={iluminare:Lightbulb,rucsacuri:Backpack,ochelari:Glasses,manusi:Hand,"piese-consumabile":Settings,protectie:ShieldCheck};
export function OemFinder({brand,universe,data,resourcePhoto,catalogues}:BrandProps&{resourcePhoto:{photo?:string;alt:string};catalogues?:{title:string;external?:string}[];data?:OemCatalogue}){
  const f=useFinder(data?.models??[],brand.name);
  const [category,searched]=[f.get("categorie"),!!f.get("cautat")];
  const Icon={velo:Bike,moto:Bike,"atv-ssv":Car,marine:Ship,snow:Snowflake}[universe];
  const taxonomy=shopCategories.filter(c=>(c.universeIds as string[]).includes(universe)&&!["biciclete","incaltaminte","imbracaminte","casti"].includes(c.id));
  const categories=new Map(data?.items.map(i=>[i.category,i.categoryName]));
  if(!categories.size)for(const c of taxonomy)categories.set(c.id,c.name);
  const applicable=data?.items.filter(i=>i.variantId===f.variant?.id)??[];
  const results=searched?applicable.filter(i=>!category||i.category===category):[];
  const details={...f.details,category:categories.get(category)};
  const context={brand,universe,definitionId:f.model?.id,variantId:f.variant?.id,topic:"accesorii" as const};
  const missing=!f.model?"Alege un model.":f.years.length&&!f.year?"Alege anul modelului.":!f.variant?"Alege configurația exactă sau solicită o verificare.":"";
  return <section className="brand-section finder">
    <BrandResources {...resourcePhoto} links={catalogues}>
    <h2 className="vehicle-title">Accesorii OEM {brand.name}</h2>
    <p className="brand-summary">Selectează modelul și configurația pentru a căuta accesoriile originale documentate sau cere ajutorul echipei EST BIKE ADVENTURE.</p>
    </BrandResources>
    {!data?<p role="alert">Catalogul nu a putut fi încărcat. <button onClick={()=>location.reload()}>Reîncearcă</button></p>:<>
    {f.garage}
    <form className="finder-bar" onSubmit={e=>{e.preventDefault();f.set({cautat:"1"})}}>
      <h3><Icon/>Găsește accesorii<br/>compatibile</h3>{f.controls}
      <button className="vehicle-button primary"><Search/>Caută accesorii</button></form>
    {searched&&missing&&<p role="alert">{missing}</p>}
    <div className="brand-sub"><h3>{data.items.length?"Explorează categorii de accesorii OEM":"Categorii pentru care poți cere informații"}</h3>
      {category&&<button onClick={()=>f.set({categorie:""})}>Toate categoriile</button>}</div>
    <div className="finder-categories">{Array.from(categories,([id,name])=>{
      const file=categoryImages[universe]?.[id]??taxonomy.find(c=>c.id===id)?.image;
      const Mark=icons[id]??Package;
      return <button key={id} type="button" className="brand-tile" aria-pressed={category===id}
        onClick={()=>f.set({categorie:category===id?"":id,cautat:f.variant?"1":""})}>
        {file&&<Photo file={file} sizes="(max-width:760px) 50vw, 18vw"/>}<Mark/>{name}<ArrowRight/></button>;
    })}</div>
    <div aria-live="polite">{results.length?<div className="oem-results">{results.map(i=><article key={i.slug+i.reference}>
      {i.photo&&<div><Photo file={i.photo} alt={i.name} sizes="300px"/></div>}
      <h3>{i.name}</h3><p>{brand.name} · {i.categoryName} · {i.reference}</p>
      <strong>{i.verdict==="incompatible"?"Incompatibilitate documentată":i.verdict!=="compatible"?"Compatibilitate neverificată":i.conditions?"Compatibilitate condiționată":"Compatibilitate documentată"}</strong>
      <details><summary>Detalii și condiții</summary><p>{i.description}</p><p>{i.conditions}</p><p>{Object.values(f.details).join(" · ")}</p>
        <ManufacturerEnquiry {...context} details={{...details,reference:i.reference,accessory:i.name}}/></details>
    </article>)}</div>:<div className="finder-info"><Package/><div>
      <h3>{!data.items.length?"Nu avem momentan accesorii OEM listate pentru "+brand.name:
        !searched||missing?"Identifică modelul și configurația":category&&applicable.length?"Niciun rezultat în categoria aleasă":"Nu avem asocieri OEM publicate pentru această configurație"}</h3>
      <p>{details.category?details.category+" · ":""}Spune-ne ce accesoriu cauți și cum vrei să îl folosești.</p></div>
      <ManufacturerEnquiry {...context} details={details} action="Solicită informații despre accesorii"/>
      {searched&&<button onClick={()=>f.set({},true)}>Resetează filtrele</button>}</div>}</div>
    <div className="finder-tips">{hints.map(([Mark,title,text])=><div key={title}><Mark/><div><strong>{title}</strong><p>{text}</p></div></div>)}</div>
    <Link className="vehicle-text" href={kitHref({univers:universe,marca:brand.slug,vehicleDefinitionId:f.model?.id,vehicleVariantId:f.variant?.id,sursa:"manufacturer"})}>Echipamente generale · Build Your Kit <ArrowRight/></Link>
    </>}
  </section>;
}
