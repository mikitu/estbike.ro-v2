/* eslint-disable @next/next/no-img-element -- The same renderer serves WEB and the staff preview proxy. */
import {
  Waves, Monitor, Snowflake, Glasses, Backpack, Shirt, Hand, Footprints, CarFront, ChartNoAxesColumnIncreasing, ArrowUpRight,ArrowDown, Zap, Fuel, Disc3, Target, Trees, Maximize, Coins, Ruler, Bike, Briefcase, CloudSun, Lightbulb, Route, Scale, Tent, Utensils, ArrowRight, Camera, Trophy, CalendarDays, Check, Clock3, Compass, Flag, Gauge, HardHat, Layers3, Leaf, Mountain,
  Map as MapIcon, MapPin, Package, Settings, ShieldCheck, UsersRound, Weight, Wrench, X, BookOpen, Quote,
} from "lucide-react";
import { Fragment, type ComponentPropsWithoutRef, type CSSProperties, type ReactNode } from "react";
import type { Article, ArticleBlock, ArticleCard, ReferenceOption } from "../../../../packages/api-client/editorial";
import { vehicleLink,vehicleSegments,vehicleTypes } from "../../lib/vehicles/config";
import { kitHref, kitTemplates } from "../../lib/kit/config";
import { universeHref } from "../../lib/adventure";
import { articlePath, hubPath, journalPath, seasonPath } from "../../lib/editorial/links";
import { CollectionMap,collectionRows,labels } from "../adventure/collection";
import { AdventureTrack } from "../adventure/track";
import { formatMoney } from "../../lib/shop/types";
import { Contents, GalleryStrip, PhotoGallery, ShareArticle } from "./controls";
import { RouteExample } from "./route-example";
import { Preparation } from "./preparation";
import { findPublishedDailyTips } from "../../lib/nea-gica";
import type { DailyTip } from "../../../../packages/api-client/daily-tips";
import "./article.css";
import "./journal.css";
import "./destination-magazine.css";
import "./discovery.css";
import "./equipment.css";
import "./choices.css";

export const editorialCategory: Record<ArticleCard["category"],string> = {
  ghid:"Ghid",review:"Review",povesti:"Povești",destinatii:"Destinație",trasee:"Trasee",
};
const universeNames = { moto:"MOTO",velo:"VELO","atv-ssv":"ATV & SSV",snow:"SNOW",marine:"WATER & MARINE" };
const icons = { waves:Waves,display:Monitor,snowflake:Snowflake,goggles:Glasses,backpack:Backpack,jacket:Shirt,gloves:Hand,footwear:Footprints, vehicle:CarFront,levels:ChartNoAxesColumnIncreasing,map:MapIcon,uphill:ArrowUpRight,downhill:ArrowDown,power:Zap,fuel:Fuel,wheel:Disc3, target:Target,trees:Trees,size:Maximize,coins:Coins,ruler:Ruler,team:UsersRound,calendar:CalendarDays,route:Route,weather:CloudSun,bag:Briefcase,scale:Scale,tent:Tent,food:Utensils,bike:Bike,clock:Clock3,pin:MapPin, layers:Layers3,settings:Settings,mountain:Mountain,shield:ShieldCheck,engine:Gauge,traction:Compass,
  suspension:Wrench,load:Weight,helmet:HardHat,tools:Wrench,flag:Flag,leaf:Leaf,compass:Compass };
const callouts = { sfat:"Sfat",important:"Important",atentie:"Atenție",nota:"Notă editorială",practic:"Informație practică" };
type Asset = Article["media"][number];
type Reference = Pick<ReferenceOption,"kind"|"id">;
type Image = {mediaRef:string;alt?:string;caption?:string;credit?:string};
type Context = "showroom"|"equipment"|"kit"|"club"|"map"|"ride-together"|"adventure-365"|"service"|"universe";
type CallToAction = NonNullable<Extract<ArticleBlock,{type:"cta"}>["content"]["cta"]>;
type Presentation = {
  data:Article;
  asset:(image:Image | undefined)=>Asset | undefined;
  reference:(reference:Reference | undefined)=>ReferenceOption | undefined;
  assetHref:(url:string)=>string;
  preview:boolean;
  dailyTips: ReadonlyMap<string, DailyTip>;
};
const anchor = (block:ArticleBlock) => block.anchor ?? ("sectiune-"+block.id);
function matchingWideTables(first: ArticleBlock, second: ArticleBlock) {
  if (first.type !== "comparison-table" || second.type !== "comparison-table") return false;
  const a = first.content;
  const b = second.content;
  return !a.fromCards && !b.fromCards && !a.specFields?.length && !b.specFields?.length
    && a.columns.length === b.columns.length && a.rows.length === b.rows.length
    && a.rowHeading === b.rowHeading
    && a.columns.every((column, index) => column.title === b.columns[index].title)
    && a.rows.every((row, index) => row.label === b.rows[index].label);
}

const dateFormat = new Intl.DateTimeFormat("ro-RO",{dateStyle:"long",timeZone:"Europe/Bucharest"});

function Icon({name}:{name?:keyof typeof icons}) {
  const Symbol = icons[name ?? "compass"];
  return <Symbol aria-hidden="true"/>;
}

const internalEditorialHosts = new Set(["estbike.ro", "www.estbike.ro", "web-1ntd.vercel.app"]);

function EditorialLink({href,...props}:ComponentPropsWithoutRef<"a">) {
  const url = href && URL.parse(href,"https://estbike.ro");
  const external = url && (url.protocol === "https:" || url.protocol === "http:")
    && !internalEditorialHosts.has(url.hostname);
  return <a {...props} href={href} target={external ? "_blank" : undefined}
    rel={external ? "noopener noreferrer" : undefined}/>;
}

function Action({href,children,outline=false}:{href:string;children:ReactNode;outline?:boolean}) {
  return <EditorialLink className="ed-action" data-outline={outline || undefined} href={href}>{children}<ArrowRight size={18} aria-hidden="true"/></EditorialLink>;
}

function actionHref(action:CallToAction|undefined,p:Presentation) {
  if (!action) return;
  const universe = p.data.primaryUniverse;
  if(action.blockId){
    const target=p.data.document.blocks.find(b=>b.id===action.blockId);
    return target?"#"+anchor(target):undefined;
  }
  const segment=vehicleSegments[universe].find(([id])=>id===action.activity)?.[0];
  // Only pass a shared, resolved discovery category. This is a browsing hint.
  const categorySlug = (reference:Reference|undefined) => {
    const ref=p.reference(reference);
    return ref?.kind==="category" && ref.href?.startsWith("/echipamente/") ? ref.href.slice("/echipamente/".length) : undefined;
  };
  const categories = new Set(action.context === "kit" ? p.data.document.blocks.flatMap(block =>
    block.type === "products" ? (block.content.discovery ?? []).flatMap(item => {
      const category=categorySlug(item.reference);
      return category ? [category] : [];
    }) : []) : []);
  const comparisonCategories = new Set(action.context==="kit" && !categories.size ? p.data.document.blocks.flatMap(block =>
    block.type==="comparison-cards" ? block.content.items.flatMap(item=>{
      const category=categorySlug(item.reference);
      return category && kitTemplates[universe].some(slot=>slot.category===category) ? [category] : [];
    }) : []) : []);
  const kitCategories=categories.size ? categories : comparisonCategories;
  const urls:Record<Context,string> = {
    showroom:vehicleLink({univers:universe,segment,tip:vehicleTypes[universe].find(([id])=>id===(action.vehicleType??action.activity))?.[0]}),equipment:"/echipamente?univers="+universe+(action.catalogueSearch?"&q="+encodeURIComponent(action.catalogueSearch):""),
    kit:kitHref({univers:universe,activitate:action.activity,sursa:"articol",articol:p.data.id,categorie:kitCategories.size===1?[...kitCategories][0]:undefined,vehicleDefinitionId:p.data.template==="vehicle-review"?p.data.document.relationships.map(ref=>p.reference(ref)).find(r=>r?.kind==="vehicle"&&r.detail===universe)?.definitionId:undefined}),club:"/adventure-club",map:"/adventure-map?univers="+universe,service:"/service",
    "ride-together":hubPath+"/ride-together?universe="+universe,"adventure-365":seasonPath(),universe:universeHref(universe),
  };
  if(action.context)return urls[action.context];
  const category=categorySlug(action.reference);
  return category ? "/echipamente/"+category+"?univers="+universe : p.reference(action.reference)?.href;
}

function ContextAction({action,p,outline}:{action?:CallToAction;p:Presentation;outline?:boolean}) {
  const href=actionHref(action,p);
  return action && href ? <Action href={href} outline={outline}>{action.label}</Action> : null;
}

function ArticleImage({image,p,ratio,focusY,enlarge=false}:{image:Image|undefined;p:Presentation;ratio?:string;focusY?:number;enlarge?:boolean}) {
  const asset = p.asset(image);
  if (!asset) return null;
  const url = p.assetHref(asset.href);
  const caption = image?.caption ?? asset.caption;
  const credit = image?.credit ?? asset.credit;
  const illustrated=asset.illustrative && !p.data.template.startsWith("adventure-") && !p.data.document.composition;
  const alt = image?.alt ?? asset.alt ?? "";
  const style = {
    ...(ratio ? {aspectRatio:ratio,"--ed-media-ratio":ratio} : {}),
    ...(focusY!==undefined ? {objectPosition:"50% "+focusY+"%"} : {}),
  } as CSSProperties;
  const photo = <img src={url} alt={alt} loading="lazy" decoding="async" style={ratio||focusY!==undefined ? style : undefined}/>;
  return <figure className="ed-image">
    {enlarge ? <a href={url} target="_blank" rel="noreferrer" aria-label={alt ? "Deschide imaginea: "+alt : "Deschide imaginea la dimensiunea completă"}>{photo}</a> : photo}
    {(caption || credit || illustrated) && <figcaption>{[caption,illustrated?"Imagine ilustrativă":null,credit].filter(Boolean).join(" · ")}</figcaption>}
  </figure>;
}

function Paragraphs({items}:{items:readonly string[]}) {
  return <div className="ed-prose">{items.map((text,index)=><p key={index}>{text}</p>)}</div>;
}

function Items({items,negative=false}:{items?:readonly string[];negative?:boolean}) {
  if (!items?.length) return null;
  const Mark = negative ? X : Check;
  return <ul className="ed-points" data-negative={negative || undefined}>{items.map((item,index)=>
    <li key={index}><Mark size={16} aria-hidden="true"/><span>{item}</span></li>
  )}</ul>;
}

type Choice = {fitAttributeId?:string;topic?:string;cta?:CallToAction;allUniverses?:boolean;reference?:Reference;fallback?:CallToAction;reason?:string;image?:Image;imageStyle?:"cover"};
function Recommendations({items,p,commercial=false,carousel=false}:{items:readonly Choice[];p:Presentation;commercial?:boolean;carousel?:boolean}) {
  const seen = new Set<string>();
  const eligible = items.flatMap(item=>{
    const target=p.reference(item.reference);
    const href=actionHref(item.fallback,p);
    const ref=target??(href?{kind:"vehicle",id:href,title:item.fallback!.label,href} as ReferenceOption:undefined);
    if (!ref?.href || (item.cta&&!actionHref(item.cta,p))) return [];
    const key=ref.kind==="category"&&item.topic?ref.id+":"+item.topic:ref.id;
    if(seen.has(key))return [];
    seen.add(key);
    const fit=item.fitAttributeId?ref.specifications?.find(s=>s.attributeId===item.fitAttributeId):undefined;
    if(item.fitAttributeId&&!fit)return [];
    return [{...item,key,ref,fit,discovery:!target}];
  });
  if (!eligible.length) return null;
  const cards=eligible.map(({ref,reason,image,imageStyle,discovery,allUniverses,cta,topic,key,fit})=>
    <article className={commercial?"ed-product":"ed-module"} key={key}>
      <a href={cta?actionHref(cta,p):ref.kind==="category"&&!allUniverses?ref.href+"?univers="+p.data.primaryUniverse:ref.href} className="ed-discovery-link" title={carousel?reason:undefined}>
        {commercial && (carousel || ref.kind!=="category" || p.asset(image) || ref.image) && <div className="ed-product-image" data-image-style={p.asset(image)?imageStyle:undefined}>{p.asset(image)?<img src={p.assetHref(p.asset(image)!.href)} alt={image?.alt??""} loading="lazy"/>:ref.image
          ? <img src={p.assetHref(ref.image)} alt="" loading="lazy" decoding="async"/> : <Package size={28} aria-hidden="true"/>}</div>}
        <div className="ed-module-body">
          <h3>{ref.kind==="category"&&topic?topic:ref.title}</h3>
          {fit && <small className="ed-fit-models" title={fit.label}>{fit.value}</small>}
          {reason && (!carousel||allUniverses) && <p>{reason}</p>}
          {carousel && !ref.catalogueOnly && ref.currency==="RON" && ref.priceMinor!=null && <strong>{formatMoney(ref.priceMinor)}</strong>}
          {ref.detail && ["session","destination","route"].includes(ref.kind) && <p>{ref.detail}</p>}
          <span className="ed-discovery-action">{cta?cta.label:discovery?"Explorează modelele":commercial?(ref.kind==="vehicle"||ref.kind==="configuration"?"Vezi în showroom":ref.kind==="category"?"Vezi categoria":"Vezi în catalog"):ref.kind==="vehicle"||ref.kind==="configuration"?"Descoperă modelul":"Vezi detalii"}<ArrowRight size={16}/></span>
        </div>
      </a>
    </article>
  );
  return carousel ? <div className="ed-shop"><GalleryStrip label="Produse" products>{cards}</GalleryStrip></div>
    : <div className={commercial?"ed-products":"ed-grid"}>{cards}</div>;
}

type ReviewProducts = Extract<ArticleBlock,{type:"products"}>["content"];
function reviewProducts(content:ReviewProducts,p:Presentation,heading?:string) {
  const primary=p.reference(content.reviewed);
  const category=p.reference(content.category);
  const target=primary??category;
  const items=content.items.flatMap(item=>{
    const ref=p.reference(item.reference);
    return ref?.href?[{ref,reason:item.reason}]:[];
  });
  if (!target?.href && !items.length) return null;
  function card(ref:ReferenceOption,action?:string,reason?:string) {
    const href=ref.kind==="category"?ref.href+"?univers="+p.data.primaryUniverse:ref.href;
    const img=ref.image??(ref.kind==="category"?p.data.hero?.href:undefined);
    return <a className="ed-review-card" href={href} key={ref.id} data-category={ref.kind==="category"||undefined}>
      {img && <img src={p.assetHref(img)} loading="lazy" alt=""/>}
      <div><strong>{ref.title}</strong>{reason && <small>{reason}</small>}
        {!ref.catalogueOnly && !!ref.priceMinor && ref.currency==="RON" && <b>{formatMoney(ref.priceMinor)}</b>}
        {!ref.catalogueOnly && ref.available!==undefined && <small>{ref.available?"În stoc":"Indisponibil"}</small>}
      </div>
      {action?<span>{action}<ArrowRight size={16}/></span>:<ArrowRight size={18}/>}
    </a>;
  }
  return <div className="ed-review-products">
    {target?.href && <div><h2 className="ed-heading">{content.featuredHeading??"Produsul analizat"}</h2>
      {card(target,content.actionLabel??(primary?"Vezi produsul în magazin":"Descoperă categoria"))}</div>}
    {!!items.length && <div><h2 className="ed-heading">{content.alternativesHeading??heading??"Alternative"}</h2>
      <div className="ed-review-alternatives">{items.map(({ref,reason})=>card(ref,undefined,reason))}</div></div>}
  </div>;
}

function equipment(p:Presentation) {
  const entry=p.data.document.blocks.find(block=>block.type==="product-specifications");
  return entry?.type==="product-specifications" ? p.reference(entry.content.reference) : undefined;
}
function technicalFields(block:Extract<ArticleBlock,{type:"product-specifications"}>,p:Presentation) {
  const ref=p.reference(block.content.reference);
  return block.content.fields.flatMap(field=>{
    const attribute=ref?.specifications?.find(s=>s.attributeId===field.attributeId);
    return attribute ? [{title:field.label??attribute.label,description:attribute.value,icon:field.icon,blockId:block.id}] : [];
  });
}

type Detail = NonNullable<Extract<ArticleBlock,{type:"pros-cons"}>["content"]["positiveDetails"]>[number];
function Observations({items}:{items?:Detail[]}) {
  return items?.map((item,i)=><p key={i}><strong>{item.statement}</strong> · {({documented:"Documentat",evaluate:"De evaluat",limitation:"Limită"})[item.classification]}
    {item.explanation && <> — {item.explanation}</>} {item.evidence && <EditorialLink href={item.evidence.url}>{item.evidence.label}</EditorialLink>}</p>);
}

type Specs=NonNullable<ReferenceOption["vehicleSpecifications"]>;
function vehicleFields(spec:Specs){
  const unit=(v:number|undefined,suffix:string)=>v==null?undefined:v.toLocaleString("ro-RO")+" "+suffix;
  const field=(label:string,value:string|undefined,icon:keyof typeof icons)=>({label,value,icon});
  return {
    locuri:field("Locuri",spec.seats?.toString(),"team"),tractiune:field("Tracțiune",spec.drive,"traction"),
    tipMotor:field("Motor",[unit(spec.cilindree,"cm³"),spec.tipMotor].filter(Boolean).join(", "),"engine"),
    cilindree:field("Cilindree",unit(spec.cilindree,"cm³"),"engine"),putere:field("Putere",unit(spec.putere,"CP"),"power"),
    cuplu:field("Cuplu",unit(spec.cuplu,"Nm"),"settings"),greutate:field(spec.massBasis?"Greutate ("+spec.massBasis+")":"Greutate",unit(spec.greutate,"kg"),"load"),
    rezervor:field("Rezervor",unit(spec.rezervor,"l"),"fuel"),transmisie:field("Transmisie",spec.transmisie,"route"),
    alimentare:field("Alimentare",spec.alimentare,"fuel"),platforma:field("Platformă",spec.platforma,"layers"),
    suspensieFata:field("Suspensie față",spec.suspensieFata,"suspension"),suspensieSpate:field("Suspensie spate",spec.suspensieSpate,"suspension"),
    senila:field("Șenilă",spec.senila,"ruler"),profilSenila:field("Profil șenilă",spec.profilSenila,"traction"),
    carena:field("Carenă",spec.carena,"waves"),propulsie:field("Propulsie",spec.propulsie,"settings"),
    afisaj:field("Afișaj",spec.afisaj,"display"),depozitare:field("Depozitare",unit(spec.depozitare,"l"),"bag"),
    sarcina:field("Sarcină maximă",unit(spec.sarcina,"kg"),"load"),
    schiuri:field("Schiuri",spec.schiuri,"mountain"),putereHp:field("Putere declarată",unit(spec.putereHp,"hp"),"power"),
    cadru:field("Cadru",spec.cadru,"layers"),marimeCadru:field("Mărime cadru",spec.marimeCadru,"size"),
    roti:field("Roți",spec.roti,"wheel"),suspensie:field("Suspensie",spec.suspensie,"suspension"),asistenta:field("Asistență",spec.asistenta,"power")
  };
}

function renderBlock(block:ArticleBlock,p:Presentation):ReactNode {
  const group=p.data.document.blocks.find(b=>b.type==="comparison-cards"&&(b.content.presentation==="guide"||b.content.presentation==="use-cases"));
  const cards=group?.type==="comparison-cards"?group.content.items:[];
  switch(block.type) {
    case "facts":
      return block.content.items.length?<dl className="ed-facts">{block.content.items.map((item,i)=>
        <div key={i}><dt><Icon name={item.icon}/>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>:null;
    case "preparation": {
      if (!block.content.groups.length) return null;
      const images=Object.fromEntries(p.data.media.map(m=>[m.mediaRef,p.assetHref(m.href)]));
      return <Preparation key={[p.data.id,block.id,p.data.revision].join("-")} block={block} images={images} references={p.data.references}
        articleId={p.data.id} slug={p.data.slug} revision={p.data.revision??1} preview={p.preview}
        universe={p.data.primaryUniverse} highlights={p.data.document.highlights}
        icons={block.content.groups.map(group=><Icon name={group.icon} key={group.groupId}/>)}/>;
    }
    case "product-specifications": {
      const fields=technicalFields(block,p);
      const ref=p.reference(block.content.reference);
      if (!fields.length || !ref?.href) return null;
      return <div className="ed-spec-panel">
        <dl><div><dt>Model</dt><dd><a href={ref.href}>{ref.title}</a></dd></div>
          {fields.map(field=><div key={field.title}><dt>{field.title}</dt><dd>{field.description}</dd></div>)}</dl>
        {block.content.source && <EditorialLink href={block.content.source.url}>{block.content.source.label} ↗</EditorialLink>}
      </div>;
    }
    case "rich-text": {
      const photo=equipment(p)?.photos?.find(item=>item.photoId===block.content.photoId);
      const formatted=<div className="ed-prose">
        {block.content.sections?.map((section,index)=>{
          if (section.type==="heading") return <h3 key={index}>{section.text}</h3>;
          if (section.type==="paragraph") return <p key={index}>{section.parts.map((part,partIndex)=>{
            const text = part.emphasis==="bold"?<strong>{part.text}</strong>:part.emphasis==="italic"?<em>{part.text}</em>:part.text;
            return part.url?<EditorialLink key={partIndex} href={part.url}>{text}</EditorialLink>:<span key={partIndex}>{text}</span>;
          })}</p>;
          const List = section.type==="ordered"?"ol":"ul";
          return <List key={index}>{section.items.map((item,itemIndex)=><li key={itemIndex}>{item}</li>)}</List>;
        })}
      </div>;
      return <div className={photo||p.asset(block.content.image)?"ed-split":"ed-text"} data-media-side={block.content.mediaSide}
        data-media-layout={block.content.mediaLayout} data-media-fit={block.content.mediaFit}
        data-framed={block.content.framed||undefined} data-illustration={block.content.illustration||undefined}><div><Paragraphs items={block.content.paragraphs}/>
        {block.content.moreTitle && block.content.sections?.length?<details id={anchor(block)+"-detalii"}><summary>{block.content.moreTitle}</summary>{formatted}</details>:formatted}
      </div>{photo?<figure className="ed-image ed-product-detail"><img src={p.assetHref(photo.href)} alt={photo.alt}
        style={{objectPosition:"50% "+(block.content.focusY??50)+"%",aspectRatio:block.content.ratio??"16 / 9","--ed-media-ratio":block.content.ratio} as CSSProperties}/></figure>:
        <ArticleImage image={block.content.image} p={p} ratio={block.content.ratio??"16 / 9"} focusY={block.content.focusY}/>}</div>;
    }
    case "introduction":
      return <div className={p.asset(block.content.image)?"ed-split":"ed-introduction"} data-media-side={block.content.mediaSide}>
        <div>{block.content.summary && <p className="ed-intro-summary">{block.content.summary}</p>}
          <Paragraphs items={block.content.paragraphs}/>{block.content.author && <p className="ed-credit">{block.content.author}</p>}</div>
        <ArticleImage image={block.content.image} p={p} ratio={block.content.ratio??"16 / 9"}/>
      </div>;
    case "image":
      if (!p.asset(block.content.image)) return null;
      return <div data-align={block.content.alignment}><ArticleImage image={block.content.image} p={p} ratio={block.content.ratio} enlarge/></div>;
    case "gallery": {
      if (block.placement==="sidebar" || block.content.photos?.length) {
        const photos = block.content.items.flatMap(item=>{
          const asset=p.asset(item);
          const alt=item.alt??asset?.alt??"";
          return asset?[{src:p.assetHref(asset.href),alt,caption:(item.caption??alt)+(asset.illustrative?" · Imagine ilustrativă":"")}]:[];
        });
        for (const item of block.content.photos??[]) {
          const photo=equipment(p)?.photos?.find(entry=>entry.photoId===item.photoId);
          if (photo) photos.push({src:p.assetHref(photo.href),alt:photo.alt,caption:item.caption??photo.alt});
        }
        return photos.length?<PhotoGallery photos={photos}/>:null;
      }
      const images = block.content.items.filter(image=>p.asset(image)).map((image,index)=>
        <ArticleImage key={index} image={image} p={p} ratio="4 / 3" enlarge/>);
      if (!images.length) return null;
      return block.content.layout==="strip" ? <GalleryStrip label={block.heading??"Galerie foto"}>{images}</GalleryStrip>
        : <div className="ed-gallery">{images}</div>;
    }
    case "video":
      if (!block.content.url) return null;
      return <div className="ed-module ed-split">
        <div className="ed-module-body"><h3>{block.content.title}</h3><p>{block.content.description}</p>
          <Action href={block.content.url}>Deschide videoclipul</Action>
          {block.content.transcript && <details><summary>Transcriere</summary><p>{block.content.transcript}</p></details>}
        </div><ArticleImage image={block.content.poster} p={p} ratio="16 / 9"/>
      </div>;
    case "equipment-cards": {
      if (!block.content.items.length) return null;
      const layered=block.content.presentation==="layers";
      return <div className="ed-gear" data-layers={layered||undefined}>{block.content.items.map((item,index)=>{
        const category=p.reference(item.category), article=p.reference(item.article);
        return <details key={item.itemId}>
          <summary>
            <ArticleImage image={item.image} p={p}/>
            <span><strong>{layered?<b>{index+1}</b>:<Icon name={item.icon}/>}{item.title}</strong>
              {item.description&&<small>{item.description}</small>}</span>
            <ArrowRight aria-hidden="true"/>
          </summary>
          <div>{item.purpose&&<p>{item.purpose}</p>}
            {category?.href&&<a href={category.href}>Catalog · {category.title} ↗</a>}
            {article?.href&&<a href={article.href}>{article.title} ↗</a>}
            <ContextAction action={item.cta} p={p}/>
          </div>
        </details>;
      })}</div>;
    }
    case "comparison-cards":
      if (!block.content.items.length) return null;
      if(block.content.presentation==="profiles")return <div className="ed-profiles">{block.content.items.map((item,index)=>{
        const href=actionHref(item.cta,p)??p.reference(item.reference)?.href;
        const body=<><ArticleImage image={item.image} p={p}/><h3><Icon name={item.icon}/>{item.title}</h3><p>{item.description}</p></>;
        return href?<a href={href} key={index} title={item.cta?.label}>{body}</a>:<div key={index}>{body}</div>;
      })}</div>;
      return <div className="ed-grid ed-comparisons" data-presentation={block.content.presentation}>{block.content.items.map((item,index)=>
        <article className="ed-module" key={item.itemId??index}>
          <ArticleImage image={item.image} p={p} ratio="5 / 2"/>
          <div className="ed-module-body">
            <h3>{item.icon&&<Icon name={item.icon}/>}{item.title}</h3>
            {item.subtitle && block.content.presentation!=="use-cases" && <strong>{item.subtitle}</strong>}
            {item.description && <p>{item.description}</p>}
            <Items items={item.features}/><Items items={item.advantages}/><Items items={item.limitations} negative/>
            {block.content.presentation==="use-cases" && item.summary && <p className="ed-fit">{item.summary}</p>}
            <ContextAction action={item.cta ?? (item.reference?{label:"Vezi detalii",reference:item.reference}:undefined)} p={p} outline/>
          </div>
        </article>)}</div>;
    case "collection-map": {
      const rows=collectionRows(p.data);
      if(!rows.some(r=>r.point))return null;
      const query=new URLSearchParams({articol:p.data.slug,univers:p.data.primaryUniverse});
      return <><CollectionMap rows={rows} relief={block.content.relief?p.assetHref("/assets/editorial/relief-ro.webp"):undefined} tracks={block.content.tracks}/>
        <Action href={"/adventure-map?"+query}>{block.content.actionLabel}</Action></>;
    }
    case "route-collection": {
      const rows=collectionRows(p.data);
      if(!rows.length)return null;
      const {fields,comparisonTitle,columns,numbered}=block.content;
      const visible=columns.filter(key=>rows.some(row=>row.fields[key] && (key!=="destination" || row.fields[key]!==row.title)));
      return <>
        <ol className="ed-itineraries" data-compact={block.content.compact||undefined} data-numbered={numbered||undefined}>{rows.map(row=><li key={row.id} id={row.id}>
          <a href={row.href}>
            <ArticleImage image={row.entry.image} p={p}/>
            <b>{row.number}</b>
            <div><h3>{fields.includes("surface")&&<MapPin size={16} aria-hidden="true"/>}{row.title}</h3><p>{row.entry.summary}</p>
              <div>{fields.map(key=>row.fields[key]&&<span key={key}>
                <Icon name={key==="destination"?"pin":key==="region"?"mountain":key==="surface"||key==="type"?"waves":key==="context"?"compass":"route"}/>{row.fields[key]}</span>)}</div>
            </div>
            <ArrowRight/>
          </a>
        </li>)}</ol>
        {!!visible.length && <section id={anchor(block)+"-comparatie"} className="ed-compare">
          {comparisonTitle && <h2 className="ed-heading">{comparisonTitle}</h2>}
          <div tabIndex={0} role="region" aria-label={comparisonTitle??"Comparație"}><table>
            <thead><tr>{numbered&&<th scope="col">#</th>}<th scope="col">{rows.every(row=>!row.route)?"Destinație":"Traseu"}</th>{visible.map(key=><th key={key} scope="col">{labels[key]}</th>)}</tr></thead>
            <tbody>{rows.map(row=><tr key={row.id}>{numbered&&<td>{row.number}</td>}<th scope="row"><a href={"#"+row.id}>{row.title}</a></th>
              {visible.map(key=><td key={key}>{row.fields[key]??"—"}</td>)}</tr>)}</tbody>
          </table></div>
        </section>}
      </>;
    }
    case "feature-grid":
      if(block.content.fromCards)return cards.length?<div className="ed-guide-summary">{cards.map((card,i)=>
        <div key={i}><Icon name={card.icon}/><p><b>{card.subtitle??card.title}</b> — {card.summary??card.description}</p></div>)}</div>:null;
      if (!block.content.items.length) return null;
      if (block.content.navigation) return <nav className="ed-explore">{block.content.items.map((item,i)=>{
        const href=actionHref(item.link,p);
        return href?<a key={i} href={href}><Icon name={item.icon}/>{item.title}<ArrowRight/></a>:null;
      })}</nav>;
      if (block.content.assessment) return <div className="ed-assessment">
        <strong><b>{block.content.items.length}</b>{block.content.assessment}</strong><dl>{block.content.items.map((item,i)=>
          <div key={i}><dt><Icon name={item.icon}/>{item.title}</dt><dd>{item.description}</dd></div>)}</dl>
      </div>;
      if(p.asset(block.content.image))return <div className="ed-feature-photo" data-close-up={block.content.closeUp||undefined}>
        <ArticleImage image={block.content.image} p={p}/><div>{block.content.items.map((item,index)=>
          <article key={index}><Icon name={item.icon}/><div><h3>{item.title}</h3><p>{item.description}</p>
          <ContextAction action={item.link} p={p}/></div></article>)}</div></div>;
      return <div className="ed-features">{block.content.items.map((item,index)=><article key={index}>
        <Icon name={item.icon}/><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}
        <ContextAction action={item.link} p={p} outline/>
      </article>)}</div>;
    case "comparison-table": {
      const {columns,rows,highlighted,notes} = block.content;
      const {specFields,byCriterion}=block.content;
      if(specFields?.length){
        const models=columns.flatMap(c=>{
          const ref=p.reference(c.reference);
          return ref?.href&&ref.vehicleSpecifications?[{ref,spec:ref.vehicleSpecifications,fields:vehicleFields(ref.vehicleSpecifications)}]:[];
        });
        if(!models.length)return null;
        const visible=specFields.filter(key=>models.some(m=>m.fields[key].value));
        return <div className="ed-guide-table"><div className="ed-table" role="region" aria-label={block.heading} tabIndex={0}><table>
          <thead><tr><th scope="col">#</th><th scope="col">Model</th>{visible.map(key=><th scope="col" key={key}>{models[0].fields[key].label}</th>)}</tr></thead>
          <tbody>{models.map(({ref,spec,fields},i)=><tr key={ref.id}><td>{i+1}</td>
            <th scope="row"><a href={ref.href} title={ref.title}>{spec.configuration.split(" · ")[0]} · {spec.modelYear}</a></th>
            {visible.map(key=><td key={key}>{fields[key].value??"—"}</td>)}</tr>)}</tbody>
        </table></div>{notes&&<p className="ed-credit">{notes}</p>}</div>;
      }
      if(byCriterion&&block.content.fromCards)return cards.length&&columns.length?<div className="ed-guide-table"><div className="ed-table" role="region" aria-label={block.heading} tabIndex={0}>
        <table className="ed-matrix"><thead><tr><th scope="col">Criteriu</th>{cards.map(card=><th scope="col" key={card.itemId??card.title}>{card.subtitle??card.title}</th>)}<th scope="col">Observații</th></tr></thead>
        <tbody>{columns.map(column=><tr key={column.key}>
          <th scope="row">{column.icon&&<Icon name={column.icon}/>}{column.title}</th>
          {cards.map(card=>{
            const value=card.criteria?.find(c=>c.key===column.key);
            return <td key={card.itemId??card.title}>{value?.level?<span role="img" className="ed-indicator" data-result={value.level} aria-label={value.label} title={value.label}>{value.level==="high"?"✓":value.level==="low"?"−":"~"}</span>:value?.label??"—"}</td>;
          })}<td>{column.observation}</td>
        </tr>)}</tbody></table></div></div>:null;
      if(block.content.fromCards)return cards.length&&columns.length?<div className="ed-guide-table">
        <div className="ed-table" role="region" aria-label={block.heading??"Comparație"} tabIndex={0}><table>
          <thead><tr><th scope="col">{block.content.rowHeading??"Tip"}</th>{columns.map((column,i)=><th key={i} scope="col">{column.title}</th>)}</tr></thead>
          <tbody>{cards.map((card,i)=><tr key={i}><th scope="row">{card.subtitle??card.title}</th>{columns.map((col,j)=>{
            const value=card.criteria?.find(c=>c.key===col.key);
            return <td key={j}>{value?.level&&value.level!=="variable"?<span data-level={value.level} role="img" aria-label={value.label} title={value.label}/>:value?.label??"—"}</td>;
          })}</tr>)}</tbody>
        </table></div>{notes&&<details><summary>Cum am comparat</summary>{notes}</details>}</div>:null;
      if (!columns.length || !rows.length) return null;
      return <><div className="ed-table" data-wrap={block.content.wrap&&columns.length<=3||undefined} role="region" aria-label={block.heading ?? "Tabel comparativ"} tabIndex={0}><table>
        <thead><tr><th scope="col">Criteriu</th>{columns.map((col,index)=><th key={index} data-highlight={highlighted===index || undefined} scope="col">
          {p.reference(col.reference)?.href?<a href={p.reference(col.reference)?.href}>{col.title}</a>:col.title}
        </th>)}</tr></thead>
        <tbody>{rows.map((row,index)=><tr key={index}><th scope="row">{row.label}</th>
          {row.cells.map((cell,col)=><td key={col} data-highlight={highlighted===col || undefined}>{cell}</td>)}</tr>)}</tbody>
      </table></div>{notes && <p className="ed-credit">{notes}</p>}</>;
    }
    case "geography": {
      const target = p.reference(block.content.reference) ?? p.reference(block.content.fallbackReference);
      const route = target?.route;
      const href = target?.mapHref ?? "/adventure-map?univers="+p.data.primaryUniverse;
      return <div className="ed-module ed-geography">
        {route ? <AdventureTrack segments={route.geometry.coordinates} label={"Geometrie aprobată: "+target.title} colour="#ec2733"/>
          : <ArticleImage image={block.content.image} p={p} ratio="5 / 2"/>}
        <div className="ed-module-body">
          {target && <h3><MapPin size={20} aria-hidden="true"/>{target.title}</h3>}
          {!route && target?.position && <p className="ed-location-coordinates">
            Reper · {target.position.latitude.toFixed(4)}° N, {target.position.longitude.toFixed(4)}° E
          </p>}
          {block.content.note && <p>{block.content.note}</p>}
          <Action href={href} outline>Deschide în Adventure Map</Action>
          {route?.gpxMediaId && !p.preview && <a className="ed-geo-download" href={"/adventure-media/"+route.gpxMediaId}>Descarcă GPX</a>}
        </div>
      </div>;
    }
    case "route-details": {
      if (block.content.example && p.data.isDemo && p.data.example) return <RouteExample data={p.data.example}
        id={anchor(block)} background={p.assetHref("/assets/editorial/"+block.content.example+".webp")}
        note={block.content.note} profile={block.content.profileHeading} stages={block.content.stagesHeading}/>;
      const target = p.reference(block.content.reference);
      const route = target?.route;
      const metrics = route ? {
        activity:{ label:"Activitate",value:route.activity },
        distance:{ label:"Distanță din geometrie",value:(route.distanceMeters/1000).toLocaleString("ro-RO",{maximumFractionDigits:1})+" km" },
        version:{ label:"Versiune aprobată",value:String(route.version) },
        verification:{ label:"Aprobat la",value:dateFormat.format(new Date(route.approvedAt)) },
      } : undefined;
      return <div className="ed-module ed-module-body ed-vehicle-specs ed-route-details">
        <p className="ed-spec-label"><MapIcon size={18} aria-hidden="true"/>{route?target?.title:"Planificare editorială"}</p>
        {metrics && <dl>{block.content.fields.map(key=><div key={key}><dt>{metrics[key].label}</dt><dd>{metrics[key].value}</dd></div>)}</dl>}
        {!metrics && <p>Traseu navigabil nepublicat</p>}
        {block.content.note && <p className="ed-credit">{block.content.note}</p>}
      </div>;
    }
    case "access-conditions": {
      const route = p.reference(block.content.reference)?.route;
      return <aside className="ed-callout ed-conditions"><ShieldCheck aria-hidden="true"/><div>
        <h3>{route?"Acces documentat pentru "+route.activity:"Stare actuală neconfirmată"}</h3>
        {route?.expiresAt && <p>Valabilitatea dovezii din registru: {dateFormat.format(new Date(route.expiresAt))}.</p>}
        {block.content.note && <p>{block.content.note}</p>}
        {block.content.source && <Action href={block.content.source.url} outline>{block.content.source.label}</Action>}
      </div></aside>;
    }
    case "vehicle-specifications": {
      const ref = p.reference(block.content.reference);
      const spec = ref?.vehicleSpecifications;
      if (!spec || !ref.href) return null;
      const fields = vehicleFields(spec);
      const selected = block.content.fields.map(key=>fields[key]).filter(field=>field.value);
      if (!selected.length) return null;
      return <div className="ed-module ed-module-body ed-vehicle-specs">
        <p className="ed-spec-label"><Settings size={18} aria-hidden="true"/>Showroom · {spec.configuration} · {spec.modelYear}</p>
        <dl>{selected.map(({label,value})=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {block.content.notes && <p className="ed-credit">{block.content.notes}</p>}
        {!ref.href.startsWith("/vehicule?") && <a href={ref.href}>Vezi fișa în Showroom <ArrowRight size={15} aria-hidden="true"/></a>}
        {block.content.source && <EditorialLink href={block.content.source.url}>{block.content.source.label} <ArrowRight size={15} aria-hidden="true"/></EditorialLink>}
      </div>;
    }
    case "pros-cons": {
      const {advantages,limitations,positiveTitle,negativeTitle,positiveDetails,negativeDetails}=block.content;
      const positive=!!(advantages.length||positiveDetails?.length);
      const negative=!!(limitations.length||negativeDetails?.length);
      if (!positive && !negative) return null;
      return <div className="ed-grid">
        {positive && <div className="ed-module ed-module-body"><h3>{positiveTitle??"Avantaje"}</h3><Items items={advantages}/><Observations items={positiveDetails}/></div>}
        {negative && <div className="ed-module ed-module-body"><h3>{negativeTitle??"Limitări"}</h3><Items items={limitations} negative/><Observations items={negativeDetails}/></div>}
      </div>;
    }
    case "checklist": {
      if (!block.content.items.length) return null;
      if (block.content.presentation) return <div className="ed-tips">
        <ArticleImage image={block.content.image} p={p}/><Items items={block.content.items.map(item=>item.title)}/><ContextAction action={block.content.cta} p={p}/></div>;
      const list=<ul className="ed-checklist">{block.content.items.map((item,index)=><li key={index} className="ed-module">
        <label><input type="checkbox"/><strong>{item.title}</strong>{item.important && <span>Prioritar</span>}</label>
        {item.description && <p>{item.description}</p>}
        {p.reference(item.category)?.href && <a href={p.reference(item.category)?.href}>Vezi categoria</a>}
      </li>)}</ul>;
      return p.asset(block.content.image)?<div className="ed-split"><ArticleImage image={block.content.image} p={p} ratio="5 / 2"/>{list}</div>:list;
    }
    case "steps":
      if (!block.content.items.length) return null;
      if(block.content.presentation) return <ol className="ed-process" data-steps={block.content.presentation}>{block.content.items.map((item,i)=>{
        const href=actionHref(item.link,p);
        const body=<><Icon name={item.icon}/><div><h3>{item.title}</h3><p>{item.description}</p></div></>;
        return <li key={i}>{href?<a href={href}>{body}</a>:<div>{body}</div>}</li>;
      })}</ol>;
      return <ol className="ed-steps">{block.content.items.map((item,index)=><li key={index}>
        <h3>{item.title}</h3><p>{item.description}</p>{item.warning && <p className="ed-warning">{item.warning}</p>}
        <ArticleImage image={item.image} p={p} ratio="16 / 9"/>
        {item.links?.map((link,index)=><EditorialLink key={index} href={link.url}>{link.label}</EditorialLink>)}
      </li>)}</ol>;
    case "callout":
      return block.content.text ? <aside className="ed-callout"><ShieldCheck aria-hidden="true"/><div>
        <h3>{callouts[block.content.variant]}</h3><p>{block.content.text}</p></div></aside> : null;
    case "quote": {
      const { dailyTipId, context, quote, style, attribution, source, image } = block.content;
      const dailyTip = dailyTipId ? p.dailyTips.get(dailyTipId) : undefined;
      if (dailyTipId && dailyTip?.universe !== p.data.primaryUniverse) return null;
      const quotation = dailyTip?.content ?? quote;
      const heading = dailyTip?.headline ?? context;
      return quotation ? <figure className="ed-callout" data-quote={style} data-daily-tip-id={dailyTip?.id}><div>
        {heading && <p>{heading}</p>}<blockquote>{quotation}</blockquote>
        <figcaption>{dailyTip ? "Nea Gică · Sfat publicat" : attribution}{source && <> · <EditorialLink href={source.url}>{source.label}</EditorialLink></>}</figcaption>
        <ArticleImage image={image} p={p}/></div></figure> : null;
    }
    case "faq":
      if (!block.content.items.length) return null;
      return <div className="ed-faq">{block.content.items.map((item,index)=><details key={index}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</div>;
    case "products": {
      if(block.content.fromCards)return cards.length?<Recommendations commercial carousel={block.content.carousel} p={p}
        items={cards.map(card=>({reference:card.model,image:card.exampleImage,
          fallback:card.cta?{...card.cta,label:card.title}:undefined}))}/>:null;
      if (block.content.reviewed || block.content.category || block.content.featuredHeading) return reviewProducts(block.content,p,block.heading);
      const items=block.content.fromChecklist?p.data.document.blocks.flatMap(b=>b.type==="preparation"
        ?b.content.groups.flatMap(g=>g.entries.flatMap(i=>i.recommendations??[])):[]):[...(block.content.discovery??[]),...block.content.items];
      return items.some(item=>p.reference(item.reference)?.href)?<>
        {block.content.description && <p className="ed-shop-intro">{block.content.description}</p>}
        <Recommendations items={items} p={p} commercial carousel={block.content.carousel}/>
      </>:null;
    }
    case "vehicles": case "destinations": case "events":
      return block.content.items.some(item=>p.reference(item.reference)?.href) ? <Recommendations items={block.content.items} p={p}/> : null;
    case "cta":
      return actionHref(block.content.cta,p) ? <div className="ed-callout" data-local={block.content.cta?.blockId?true:undefined}><Compass aria-hidden="true"/><div>
        <h3>{block.content.title}</h3><p>{block.content.description}</p>
        <ContextAction action={block.content.cta} p={p} outline={block.content.variant==="outline"}/>
        </div><ArticleImage image={block.content.image} p={p} ratio="16 / 9"/></div> : null;
    case "related":
      return null;
    case "conclusion":
      return <div className="ed-verdict" data-media={Boolean(p.asset(block.content.image))}>
        {p.data.template==="equipment-review"?<Trophy aria-hidden="true"/>:<ShieldCheck aria-hidden="true"/>}<div>{block.content.title && <h3>{block.content.title}</h3>}<Paragraphs items={block.content.paragraphs}/>
        <Items items={block.content.takeaways}/><ContextAction action={block.content.cta} p={p}/></div>
        <ArticleImage image={block.content.image} p={p} ratio="5 / 2"/>
      </div>;
  }
}

export function EditorialArticleCard({item,assetHref=(url)=>url}:{item:ArticleCard;assetHref?:(url:string)=>string}) {
  return <article className="ed-related-card"><a href={articlePath(item.slug)}>
    {item.hero && <img src={assetHref(item.hero.href)} alt="" loading="lazy" decoding="async"/>}
    <div><span className="ed-badge">{editorialCategory[item.category]}</span>
      <h3>{item.title}</h3><p><Clock3 size={14} aria-hidden="true"/>{item.minutes} min citire</p>
    </div><span className="ed-related-arrow" aria-hidden="true"><ArrowRight size={18}/></span>
  </a></article>;
}

export async function EditorialArticle({data,preview=false,mediaPrefix="",assetOrigin=""}:{
  data:Article;preview?:boolean;mediaPrefix?:string;assetOrigin?:string;
}) {
  const assetHref = (url:string)=>url.startsWith("/adventure-media/") ? mediaPrefix+url
    : url.startsWith("/assets/") ? assetOrigin+url : url;
  const media = new Map(data.media.map(asset=>[asset.mediaRef,asset]));
  const refs = new Map(data.references.map(ref=>[ref.kind+":"+ref.id,ref]));
  const tipIds = new Set(data.document.blocks.flatMap(block =>
    block.type === "quote" && !block.hidden && block.content.dailyTipId ? [block.content.dailyTipId] : []));
  const dailyTips = await findPublishedDailyTips(tipIds);
  const p:Presentation = {data,dailyTips,asset:image=>image&&media.get(image.mediaRef),
    reference:ref=>ref&&refs.get(ref.kind+":"+ref.id),assetHref,preview};
  const doc = data.document;
  const destinationMagazine = doc.template === "destination-guide" && doc.composition === "magazine";
  const adventureStory = doc.template === "adventure-story";
  const rendered = doc.blocks.map(block=>({block,body:renderBlock(block,p)})).filter(({body})=>body!==null);
  const technical=doc.blocks.flatMap(b=>b.type==="product-specifications"?technicalFields(b,p).flatMap(f=>f.icon?[{...f,icon:f.icon}]:[]):[]);
  const vehicleBand=doc.blocks.flatMap(b=>{
    if (b.type!=="vehicle-specifications" || !b.content.highlights)return [];
    const spec=p.reference(b.content.reference)?.vehicleSpecifications;
    if(!spec)return [];
    const fields=vehicleFields(spec);
    return b.content.highlights.flatMap(key=>{
      const {label,value,icon}=fields[key];
      return value?[{title:label,description:value,icon,blockId:b.id}]:[];
    });
  });
  const highlights = (vehicleBand.length?vehicleBand:technical.length?technical:doc.highlights).filter(item=>!item.blockId || rendered.some(({block})=>block.id===item.blockId));
  const vehicle = doc.relationships.map(ref=>p.reference(ref)).find(ref=>ref?.kind==="vehicle" && ref.href);
  const focal = doc.focal ?? {x:66,y:50};
  const preferred=doc.blocks.flatMap(b=>b.type==="related"?b.content.items:[]);
  const related = (preferred.length?preferred.flatMap(i=>data.related.filter(r=>r.id===i.reference?.id)):data.related).slice(0,3);
  const bodySections = rendered.filter(({block})=>block.placement!=="wide" && block.placement!=="sidebar");
  const sidebarSections=rendered.filter(({block})=>block.placement==="sidebar");
  const wideSections = rendered.filter(({block})=>block.placement==="wide");
  const wideGroups: (typeof wideSections)[] = [];
  for (const entry of wideSections) {
    const previous = wideGroups.at(-1);
    if (previous && matchingWideTables(previous[0].block, entry.block)) {
      previous.push(entry);
    } else {
      wideGroups.push([entry]);
    }
  }

  const compact=doc.composition && (doc.template==="vehicle-review"||doc.blocks.some(b=>b.type==="equipment-cards"||b.type==="route-collection"||b.type==="comparison-cards"&&(b.content.presentation==="guide"||b.content.presentation==="use-cases")));
  const sections = [...(compact?rendered:[...bodySections,...sidebarSections,...wideSections])].flatMap(({block})=>{
    if(doc.template==="adventure-preparation-guide" || (block.placement==="sidebar" && !(block.type==="preparation"&&block.content.compact) && doc.template!=="equipment-review" && !(block.type==="vehicle-specifications" && block.content.source) && !(block.type==="checklist"&&doc.blocks.some(b=>b.type==="route-collection"&&!b.content.compact)))) return [];
    const id=anchor(block);
    const entries=block.heading?[{id,heading:block.heading}]:[];
    if(block.type==="route-collection"&&block.content.comparisonTitle&&block.content.columns.some(k=>collectionRows(data).some(r=>r.fields[k])))
      entries.push({id:id+"-comparatie",heading:block.content.comparisonTitle});
    if(block.type==="pros-cons"&&!block.heading&&block.content.positiveTitle)entries.push({id,heading:block.content.positiveTitle});
    if (block.type==="rich-text" && block.content.moreTitle && block.content.sections?.length)
      entries.unshift({id:id+"-detalii",heading:block.content.moreTitle});
    if (block.type==="route-details" && block.content.example && data.example) {
      if(block.content.profileHeading) entries.push({id:id+"-profil",heading:block.content.profileHeading});
      if(block.content.stagesHeading) entries.push({id:id+"-etape",heading:block.content.stagesHeading});
    }
    return entries;
  });
  const section = ({block,body}:typeof rendered[number])=><section className="ed-section" key={block.id}
    id={anchor(block)} data-block={block.type} data-banner={block.type==="conclusion"&&block.content.banner||undefined} data-style={block.type==="checklist"?block.content.presentation:undefined}>
    {block.heading && !(block.type==="preparation"&&block.content.compact) && !(block.type==="products" && (block.content.reviewed||block.content.category||block.content.featuredHeading)) &&
      <h2 className="ed-heading">{block.placement==="sidebar" && (block.type==="conclusion"?<Trophy/>:block.type==="gallery"||block.type==="image"?<Camera/>:block.type==="quote"?<Quote/>:block.type==="facts"?(adventureStory?<BookOpen/>:<Mountain/>):block.type==="feature-grid"||block.type==="checklist"&&block.content.presentation==="tips"?null:<Settings/>)}{block.type==="conclusion" && block.content.banner && <Trophy/>}{block.type==="checklist" && block.content.presentation==="tips" && <Lightbulb/>}{block.heading}</h2>}{body}
  </section>;
  const StoryFlow = adventureStory ? "div" : Fragment;
  const inlineReading=(compact||destinationMagazine)&&!doc.blocks.some(b=>b.type==="related"&&b.placement==="wide");
  const relatedHeading = destinationMagazine ? doc.blocks.find(block=>block.type==="related")?.heading : undefined;
  const reading=!!related.length && <section className={inlineReading?"ed-related":"shell ed-shell ed-related"}>
      <h2 className="ed-heading">{relatedHeading??"Continuă lectura"}</h2>
      <div className="ed-related-grid">{related.map(item=><EditorialArticleCard key={item.id} item={item} assetHref={assetHref}/>)}</div>
    </section>;
  return <article className="ed-article" data-compact={compact||undefined} data-collection={doc.blocks.some(b=>b.type==="route-collection"&&b.content.compact)?"compact":doc.blocks.some(b=>b.type==="route-collection")||undefined} id="continut" data-editorial-template={doc.template} data-destination-magazine={destinationMagazine||undefined} data-journal={!destinationMagazine && (doc.template.startsWith("adventure-") || doc.composition) || undefined}>
    <header className="ed-hero" data-media={Boolean(data.hero)} data-sized={focal.desktopWidth||undefined}
      style={focal.desktopWidth?{"--ed-photo-width":focal.desktopWidth+"%"} as CSSProperties:undefined}>
      {data.hero && <img className="ed-hero-image" src={assetHref(data.hero.href)}
        alt={doc.hero?.alt ?? data.hero.alt ?? ""} fetchPriority="high"
        style={{"--ed-focal":focal.x+"% "+focal.y+"%"} as CSSProperties}/>}
      <div className="shell ed-shell ed-hero-inner">
        <nav className="ed-breadcrumb" aria-label="Navigare contextuală">
          <a href={hubPath}>Adventure Hub</a><span aria-hidden="true">›</span><a href={journalPath}>Articole &amp; Ghiduri</a>
          <span aria-hidden="true">›</span><span aria-current="page">{doc.title}</span>
        </nav>
        <div className="ed-hero-copy">
          <div className="ed-tags"><span className="ed-badge">{editorialCategory[doc.category]}</span>
            <a href={universeHref(data.primaryUniverse)}>{data.primaryUniverse==="velo"?"BICICLETE":universeNames[data.primaryUniverse]}</a>
            {doc.tags.map(tag=><span key={tag}>{tag}</span>)}
            {preview && <span>Previzualizare KM0</span>}
          </div>
          <h1 data-lines={doc.titleBreaks?.length||undefined}>{doc.titleBreaks?.length
            ? doc.title.split(" ").map((word,i)=><span key={i} className={doc.titleBreaks?.includes(i)?"ed-line-start":undefined}>{i?" ":""}{word}</span>)
            : doc.title}</h1>
          {(doc.subtitle ?? doc.summary) && <p className="ed-deck">{doc.subtitle ?? doc.summary}</p>}
          <div className="ed-meta">
            {doc.author && <span><Mountain className="ed-author-icon" aria-hidden="true"/>{doc.author}</span>}
            {data.publishedAt && <span><CalendarDays aria-hidden="true"/><time dateTime={data.publishedAt}>{dateFormat.format(new Date(data.publishedAt))}</time></span>}
            <span><Clock3 aria-hidden="true"/>{data.minutes} min citire</span>
            {!preview && <ShareArticle title={doc.title} path={articlePath(data.slug)}/>}
          </div>
        </div>
        {data.hero?.illustrative && !doc.template.startsWith("adventure-") && (!doc.composition || destinationMagazine) && <span className="ed-hero-credit">Imagine ilustrativă</span>}
      </div>
    </header>
    {!!highlights.length && <div className="ed-highlight-band"><div className="shell ed-shell ed-highlights">
      {highlights.map((item,index)=>{
        const section = rendered.find(({block})=>block.id===item.blockId);
        const content = <><Icon name={item.icon}/><div><strong>{item.title}</strong>{item.description && <small>{item.description}</small>}</div></>;
        const href=section?"#"+anchor(section.block):"category" in item?p.reference(item.category)?.href:undefined;
        return href?<a key={index} href={href}>{content}</a>:<div key={index}>{content}</div>;
      })}
    </div></div>}
    <StoryFlow {...(adventureStory ? { className:"ed-story-flow" } : {})}>
    <div className="shell ed-shell ed-layout">
      <div className="ed-body">
        {!destinationMagazine && !!sections.length && <Contents sections={sections} mobile/>}
        {bodySections.map((entry,index)=>{
          const before = bodySections[index-1];
          const next = bodySections[index+1];
          if (entry.block.placement==="side" && before && before.block.placement!=="side") return null;
          return entry.block.placement!=="side" && next?.block.placement==="side"
            ? <div className="ed-section-pair" key={entry.block.id}>{section(entry)}{section(next)}</div>
            : section(entry);
        })}
        {inlineReading&&reading}
      </div>
      <aside className="ed-sidebar" aria-label="Resurse pentru articol">
        {!destinationMagazine && !!sections.length && <Contents sections={sections}/>}
        {sidebarSections.map(section)}
        {doc.sidebar ? doc.sidebar.map((panel,index)=>{
          const reference = p.reference(panel.reference);
          const conditions = rendered.find(({block})=>block.type==="access-conditions");
          const config = {
            destination:{ icon:MapPin,title:reference?.title,label:"Vezi destinația",href:reference?.href },
            map:{ icon:MapIcon,title:"Adventure Map",label:"Deschide harta",href:reference?.mapHref ?? "/adventure-map?univers="+data.primaryUniverse },
            events:{ icon:UsersRound,title:"Ride Together",label:"Vezi evenimentele",href:hubPath+"/ride-together?universe="+data.primaryUniverse },
            club:{ icon:UsersRound,title:"Adventure Club",label:"Află mai multe",href:"/adventure-club" },
            conditions:{ icon:ShieldCheck,title:"Condiții pe traseu",label:"Vezi condițiile",href:conditions?"#"+anchor(conditions.block):undefined },
          }[panel.type];
          if (!config.href) return null;
          const Icon = config.icon;
          const cover = p.asset(panel.image);
          return <div className="ed-sidebar-card" key={index}>
            {cover && <img src={assetHref(cover.href)} alt="" loading="lazy"/>}
            <div><Icon aria-hidden="true"/><h2>{panel.title??config.title}</h2>
              {panel.description && <p>{panel.description}</p>}
              <Action href={config.href} outline={panel.type==="conditions"}>{config.label}</Action>
            </div>
          </div>;
        }) : <>
          <div className="ed-sidebar-card ed-universe">
            {data.hero && <img alt="" src={assetHref(data.hero.href)} loading="lazy"/>}
            <div><Mountain aria-hidden="true"/><h2>{vehicle?.title ?? universeNames[data.primaryUniverse]}</h2>
              <p>{vehicle?"Descoperă modelul și configurațiile disponibile în showroom.":"Descoperă vehiculele și echipamentul pentru acest univers."}</p>
              <Action href={vehicle?.href ?? universeHref(data.primaryUniverse)}>{vehicle?"Descoperă modelul":"Explorează universul"}</Action>
              {vehicle?.href && <Action href={vehicle.href+"?solicitare=oferta"} outline>Solicită ofertă</Action>}
            </div>
          </div>
          <div className="ed-sidebar-card ed-club">
            <div><UsersRound aria-hidden="true"/><h2>Adventure Club</h2>
              <p>Tururi, experiențe și ghiduri pentru comunitatea EST BIKE.</p>
              <Action href="/adventure-club" outline>Află mai multe</Action>
            </div>
          </div>
        </>}
        {doc.template==="vehicle-review" && !doc.sidebar && !!related.length && <div className="ed-sidebar-articles">
          <h2 className="ed-heading">Articole similare</h2>
          {related.map(item=><a href={articlePath(item.slug)} key={item.id}>
            {item.hero && <img src={assetHref(item.hero.href)} alt="" loading="lazy"/>}
            <span><strong>{item.title}</strong><small><Clock3 size={13} aria-hidden="true"/> {item.minutes} min citire</small></span>
            <ArrowRight size={17} aria-hidden="true"/>
          </a>)}
        </div>}
      </aside>
    </div>
    {!!wideGroups.length && <div className="shell ed-shell ed-wide-sections">
      {wideGroups.map(group => group.length === 1 ? section(group[0]) :
        <div className="ed-wide-table-grid" key={group[0].block.id}>{group.map(section)}</div>)}
    </div>}
    </StoryFlow>
    {!inlineReading && reading}
  </article>;
}
