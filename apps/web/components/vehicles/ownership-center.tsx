"use client";
import Link from "next/link";
import {ArrowRight,BookOpen,CalendarDays,CheckCircle2,ChevronDown,FileText,Settings,ShieldCheck,Wrench} from "lucide-react";
import {Photo} from "../visuals";
import {serviceHref,servicePath} from "../../lib/service/config";
import {vehicleBrandPath,vehicleLink} from "../../lib/vehicles/config";
import {editorialHref,journalPath} from "../../lib/editorial/links";
import {ManufacturerEnquiry} from "./manufacturer-navigation";
import {useFinder} from "./finder-controls";
import type {BrandProps,DocumentCatalogue} from "./brand-content";
const general=[
  ["Cum solicit o programare?","Completează cererea de programare și descrie problema. Echipa îți va confirma separat data și ora."],
  ["Ce informații sunt utile pentru service?","Notează modelul, anul și configurația. Descrie ce ai observat și când a apărut problema."],
  ["Când se face revizia?","Verifică intervalele din manualul modelului tău. Dacă nu ai manualul, cere informații despre configurația exactă."],
  ["Unde găsesc condițiile de garanție?","Consultă certificatul primit la achiziție și documentele aplicabile produsului și pieței tale."]
].map(([question,answer])=>({question,answer}));
const preparation=["Identifică modelul și anul","Verifică manualul configurației","Notează ultima revizie","Descrie schimbările observate","Pregătește istoricul intervențiilor"];
export function OwnershipCenter({brand,universe,content,data}:BrandProps&{data?:DocumentCatalogue}){
  const f=useFinder(data?.models??[],brand.name);
  const info=content?.ownership;
  const docs=(group?:string)=>vehicleLink({tab:"documente",univers:universe,model:f.model?.slug,an:f.year,varianta:f.variant?.id,grupa:group},vehicleBrandPath(brand.slug));
  const booking=serviceHref("programare",{univers:universe,marca:brand.name,model:f.model?.name,an:f.year?.toString(),varianta:f.variant?.id,versiune:f.variant?.label});
  const actions=[
    [Wrench,"Service și întreținere","Descoperă serviciile atelierului",servicePath],
    [ShieldCheck,"Garanție","Condiții și documente","#garantie"],
    [Settings,"Întreținere preventivă","Pregătirea pentru revizie","#intretinere"],
    [BookOpen,"Resurse utile","Manuale și ghiduri tehnice",docs()]
  ] as const;
  const workshop=info?.workshop??(universe==="velo"?"editorial/trusa-pana/proba.webp":"services/service-workshop.webp");
  const warrantyPhoto=info?.warrantyPhoto??content?.photo;
  return <section className="brand-section ownership finder">
    <div className="ownership-cover"><Photo file={workshop} sizes="80vw" alt={info?.workshop?"Service "+brand.name:"Imagine ilustrativă de atelier"}/>
      <h2 className="vehicle-title">Service &amp; garanție {brand.name}</h2>
      <p>{info?.summary||"Solicită o programare, pregătește vizita la atelier sau caută documentele de garanție pentru modelul tău."}</p>
      <div><Link className="vehicle-button primary" href={booking}><CalendarDays/>Solicită o programare <ArrowRight/></Link>
        <ManufacturerEnquiry brand={brand} universe={universe} topic="service" definitionId={f.model?.id} variantId={f.variant?.id} details={f.details}/></div>
    </div>
    {data?<details className="owner-selection"><summary>{f.model?[f.model.name,f.year,f.variant?.label].filter(Boolean).join(" · "):f.garage?"Alege vehiculul din My Garage":"Selectează modelul pentru service"}</summary><div className="docs-more">{f.garage}{f.controls}</div></details>:
      <p role="alert">Nu am putut încărca fișele modelelor. <button onClick={()=>location.reload()}>Reîncearcă</button></p>}
    <div className="owner-links">{actions.map(([Icon,name,text,href])=><Link key={name} href={href} prefetch={false}><Icon/><div><h3>{name}</h3><p>{text}</p></div><ArrowRight/></Link>)}</div>
    <div className="owner-panels">
      <article id="garantie"><h3 className="vehicle-title">Garanție {brand.name}</h3>
        <div className="owner-warranty">{warrantyPhoto&&<div className="brand-shot" data-focus="frame"><Photo file={warrantyPhoto} alt={"Detaliu "+brand.name} sizes="350px"/></div>}
        <div><p>{info?.warranty||"Condițiile garanției comerciale depind de produs, piață și data achiziției. Verifică certificatul primit de la vânzător."}</p>
        {info?.source&&<a href={info.source} target="_blank" rel="noopener noreferrer">Detalii · {info.market} ↗</a>}
        <Link prefetch={false} className="vehicle-button outline" href={docs("warranty")}><FileText/>Documente de garanție</Link></div></div>
      </article>
      <article id="intretinere"><h3 className="vehicle-title">{info?.maintenance.length?"Întreținere recomandată":"Înainte de revizie"}</h3>
        <ul>{(info?.maintenance.length?info.maintenance:preparation).map(t=><li key={t}><CheckCircle2/>{t}</li>)}</ul>
        <Link className="vehicle-text" href={editorialHref(journalPath,{universe})}>Ghiduri din Adventure Hub <ArrowRight/></Link>
      </article>
      <article><h3 className="vehicle-title">Întrebări frecvente</h3>
        {(info?.faq.length?info.faq:general).map(({question,answer})=><details key={question}><summary>{question}<ChevronDown/></summary><p>{answer}</p></details>)}</article>
    </div>
  </section>;
}
