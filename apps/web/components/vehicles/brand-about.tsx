import Link from "next/link";
import {ArrowRight,Backpack,Bike,Compass,ExternalLink,Mountain,Route,Building2,Flag,Layers} from "lucide-react";
import {articlePath,editorialHref,journalPath} from "../../lib/editorial/links";
import {loadArticle} from "../../lib/editorial/api";
import {vehicleBrandPath,vehicleLink,segmentsLabel} from "../../lib/vehicles/config";
import {manufacturerUniverseImages} from "../../lib/vehicles/manufacturers";
import {Photo,ArrowLink} from "../visuals";
import {ManufacturerEnquiry} from "./manufacturer-navigation";
import type {BrandProps,Range} from "./brand-content";

const disciplines:Record<string,[string,string,typeof Bike]>={
  mtb:["MTB","Poteci și teren accidentat",Mountain],road:["Road","Distanță și ritm pe asfalt",Route],
  gravel:["Gravel","Asfalt și drumuri de pietriș",Compass],urban:["Urban","Deplasări prin oraș",Building2],
  triathlon:["Triatlon","Pentru proba de ciclism",Flag],copii:["Copii","Primele ture pe bicicletă",Bike],
};
const order=Object.keys(disciplines);
const landscape=["velo-mtb","velo-road","velo-gravel","velo-urban","moto-adventure","moto-touring","moto-street","moto-sport","moto-off-road"];
export async function BrandAbout({brand,universe,models,content,ranges,equipment,articles}:BrandProps&{ranges:Range[];equipment:string;articles?:readonly string[]}){
  const intro=brand.relationship==="demonstration"?"":brand.description;
  const related=(await Promise.all((content?.articles.length?content.articles:articles??[]).slice(0,4).map(loadArticle)))
    .flatMap(result=>result.article?.universes.includes(universe)?[result.article]:[]);
  const cards=ranges.slice().sort((a,b)=>(order.indexOf(a.segment)+1||100)-(order.indexOf(b.segment)+1||100));
  const cover=content?.photo;
  return <section className="brand-section">
    <div className="brand-lead">
      <div>
        <h2 className="vehicle-title">Despre {brand.name}</h2>
        {intro&&<p className="brand-intro">{intro}</p>}
        {brand.extendedDescription&&brand.extendedDescription!==intro&&<p>{brand.extendedDescription}</p>}
        {brand.country&&<p className="brand-country">Țara de origine · {brand.country}</p>}
        <div className="brand-actions">
          <Link prefetch={false} className="vehicle-button primary" href={models}><Layers/>Explorează modelele</Link>
          {brand.officialWebsite&&<a className="vehicle-button outline" href={brand.officialWebsite} target="_blank" rel="noopener noreferrer"><ExternalLink/>Site-ul producătorului</a>}
        </div>
      </div>
      <div className="brand-scene"><div className="brand-shot" data-focus={cover&&content.crop?"frame":"full"}>
        <Photo file={cover??manufacturerUniverseImages[universe]} alt={cover?"Detaliu din gama "+brand.name:"Imagine ilustrativă pentru acest univers"} sizes="(max-width: 760px) 100vw, 65vw"/>
      </div></div>
    </div>
    {(content?.history||content?.philosophy)&&<div className="brand-stories">
      {content.history&&<article><div className="brand-history"><Photo file={content.historyPhoto??"hero/adventure-hub-hero.webp"} alt="" sizes="320px"/></div>
        <div><h3>Povestea {brand.name}</h3><p>{content.history}</p>
          {content.historyUrl&&<a href={content.historyUrl} target="_blank" rel="noopener noreferrer">Află mai multe <ArrowRight/></a>}</div></article>}
      {content.philosophy&&<article><div className="brand-mountain" aria-hidden/><div><h3>Filosofie</h3><p>{content.philosophy}</p>
        {content.philosophyUrl&&<a href={content.philosophyUrl} target="_blank" rel="noopener noreferrer">Descoperă filosofia {brand.name} <ArrowRight/></a>}</div></article>}
    </div>}
    {cards.length>0&&<><div className="brand-sub"><h3 className="vehicle-title">Discipline și game</h3><ArrowLink href={models}>Vezi toate modelele {brand.name}</ArrowLink></div>
      <div className="brand-disciplines">{cards.map(({segment,photo})=>{
        const [name,copy,Icon]=universe==="velo"&&disciplines[segment]||[segmentsLabel(universe,segment),"Descoperă modelele",Compass];
        const key=universe+"-"+segment;
        const file=content?.cards.find(c=>c.segment===segment)?.photo??(landscape.includes(key)?"disciplines/"+key+".webp":photo);
        return <Link className="brand-tile" data-product={file?.startsWith("showroom/")} prefetch={false} key={segment}
          href={vehicleLink({univers:universe,segment},vehicleBrandPath(brand.slug))}>
          {file&&<Photo file={file} sizes="(max-width:760px) 48vw, 18vw"/>}
          <Icon/><strong>{name}</strong><span>{copy}</span><ArrowRight className="brand-go"/></Link>;
      })}</div></>}
    <div className="brand-context">
      <Link href={equipment}><Backpack/>Build Your Kit</Link><ManufacturerEnquiry brand={brand} universe={universe} topic="gamă"/>
      {related.length?related.map(a=><ArrowLink key={a.slug} href={articlePath(a.slug)}>{a.title}</ArrowLink>):
        <ArrowLink href={editorialHref(journalPath,{universe})}>Ghiduri din Adventure Hub</ArrowLink>}
    </div>
  </section>;
}
