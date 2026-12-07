import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Cog, Layers, Search, ShieldCheck, Truck } from "lucide-react";
import type { CSSProperties } from "react";
import { DirectoryBrandLink, DirectoryConsultation, DirectoryFilters, DirectoryToolbar } from "../../../components/vehicles/directory-controls";
import { Photo } from "../../../components/visuals";
import { universes } from "../../../lib/adventure";
import { vehicleBrandPath, vehicleLink } from "../../../lib/vehicles/config";
import { directoryPath, readDirectoryQuery, type DirectoryQuery } from "../../../lib/vehicles/directory";
import { directoryResults, type DirectoryCard } from "../../../lib/vehicles/directory-results";
import type { VehicleSearchParams } from "../../../lib/vehicles/query";
import "../../../components/vehicles/showroom.css";
import "./directory.css";

const heroImage="hero/manufacturers-directory-hero.webp";
const title="Mărci de vehicule — Descoperă producătorii";
const description="Explorează mărcile de motociclete, biciclete, ATV-uri, SSV-uri, snowmobile și ambarcațiuni din universul EST BIKE ADVENTURE.";
export const metadata:Metadata={
  title,description,alternates:{canonical:directoryPath},robots:{index:false,follow:true},
  openGraph:{title,description,url:directoryPath,locale:"ro_RO",images:[{url:"/assets/"+heroImage}]},
};

const highlights=[
  [Layers,"Toate universurile de aventură"],
  [Cog,"Producători și game variate"],
  [ShieldCheck,"Consultanță specializată"],
  [Truck,"Accesorii, service și garanție"],
] as const;

function DirectoryHero({query}:{query:DirectoryQuery}){
  return <section className="directory-hero">
    <Photo file={heroImage} alt="" sizes="(max-width: 680px) 1080px, 100vw" preload />
    <div className="directory-wrap directory-hero-inner">
      <Link href={vehicleLink({univers:query.universe,tip:query.type})} className="directory-back"><ArrowLeft aria-hidden="true" />Toate vehiculele</Link>
      <h1 className="vehicle-title">Mărci de vehicule</h1>
      <div className="directory-hero-bottom">
        <p>Descoperă producătorii din universul EST BIKE ADVENTURE, cu game pentru aventură, touring, sport și explorare.</p>
        <ul className="directory-highlights">{highlights.map(([Icon,label])=><li key={label}><Icon aria-hidden="true" /><span>{label}</span></li>)}</ul>
      </div>
    </div>
  </section>;
}

function ManufacturerCard({item,query}:{item:DirectoryCard;query:DirectoryQuery}){
  const {brand,count,image,representative}=item;
  const labels=universes.filter(({slug})=>item.universes.includes(slug));
  const context=labels.map(item=>item.name).join(" · ");
  return <li>
    <DirectoryBrandLink href={vehicleLink({univers:query.universe,tip:query.type,sursa:"manufacturer_directory"},vehicleBrandPath(brand.slug))} slug={brand.slug} query={query}>
      <div className="directory-card-photo">
        <Photo file={image} alt={representative?"Imagine ilustrativă pentru "+context:"Vehicul "+brand.name+" · imagine ilustrativă"} sizes="(max-width: 680px) 125px, (max-width: 940px) 150px, 12vw" />
      </div>
      <div className="directory-card-info">
        <h3 data-long={brand.name.length>13||undefined}>{brand.logo?<Image src={"/assets/"+brand.logo} alt={brand.name} width={281} height={60} sizes="130px" />:brand.name}</h3>
        <p>{count} {count===1?"model":"modele"}</p>
        <p className="directory-context">{context}</p>
      </div>
      <span className="directory-card-action"><span>Explorează marca</span><ArrowRight aria-hidden="true" /></span>
    </DirectoryBrandLink>
  </li>;
}

function consultationSpan(count:number,columns:number){
  const remaining=(columns-count%columns)%columns;
  return remaining>=3?remaining:columns;
}

function ConsultationBanner({query,className}:{query:DirectoryQuery;className?:string}){
  return <section className={["directory-consultation",className].filter(Boolean).join(" ")}>
    <Photo file="hero/adventure-hub-hero.webp" sizes="(max-width: 680px) 100vw, 65vw" />
    <h3>Nu găsești<br />producătorul căutat?<span className="vehicle-brush" aria-hidden="true" /></h3>
    <p>Spune-ne ce marcă te interesează și îți oferim informații despre disponibilitate, modele și opțiuni.</p>
    <DirectoryConsultation query={query} />
  </section>;
}

export default async function Page({searchParams}:{searchParams:Promise<VehicleSearchParams>}){
  const params=await searchParams;
  const query=readDirectoryQuery(params);
  const {results,counts}=directoryResults(query);
  const spans={"--directory-span-wide":consultationSpan(results.length,5),"--directory-span-desktop":consultationSpan(results.length,4)} as CSSProperties;
  return <main id="continut" className="vehicle-page directory-page">
    <DirectoryHero query={query} />
    <div className="directory-wrap directory-main">
      <DirectoryFilters key={[query.universe,query.type,query.search].join("|")} query={query} counts={counts} />
      <DirectoryToolbar query={query} count={results.length} source={typeof params.sursa==="string"?params.sursa:undefined} />
      {results.length>0?<ul className="directory-grid" data-view={query.view} style={spans}>
        {results.map(item=><ManufacturerCard key={item.brand.id} item={item} query={query} />)}
        <li className="directory-banner-cell"><ConsultationBanner query={query} /></li>
      </ul>:
        <section className="directory-empty vehicle-panel">
          <Search aria-hidden="true" />
          <h3 className="vehicle-title">Nu am găsit nicio marcă</h3>
          <p>Încearcă să modifici filtrele sau contactează echipa noastră pentru informații despre producătorul care te interesează.</p>
          <div><Link href={directoryPath} className="vehicle-button outline">Resetează filtrele</Link><DirectoryConsultation query={query} /></div>
        </section>}
      <p className="directory-demo">Catalog demonstrativ · Imagini ilustrative</p>
    </div>
  </main>;
}
