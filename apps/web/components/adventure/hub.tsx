import { ExperienceFeature } from "./experience-feature";
import { RouteBookmark } from "./route-feature-controls";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bike, CalendarDays, Clock3, Compass, List, Map, MapPin, Mountain, Search, ShieldCheck, Snowflake, Users, Waves, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import type { PublicAdventureCard, PublicAdventureRecord, PublicAdventureSession } from "../../../../packages/api-client/adventure";
import { asset, shop } from "../../lib/home";
import { universes, type UniverseId } from "../../lib/adventure";
import { adventureFilters, adventureKinds, adventureRead, adventureUniverseNames, adventureUniverseDetails, browseHref, detailHref, mediaHref, roDate, sessionState, localAdventurePreview } from "../../lib/adventure-hub";
import { AdventureHub } from "../editorial";
import { mapEntryHref } from "../../lib/adventure-map";
import { queryHref, ridePath } from "../../lib/ride-together";
import { AdventureEnquiryForm } from "./enquiry";
import { kitHref } from "../../lib/kit/config";
import { AdventureGuides, AdventurePreparation, RouteOverview } from "./route-detail";
import { RouteFeature } from "./route-feature";
import { destinationIndexHref } from "../../lib/destination-discovery";
import { DestinationCard } from "./destination-card";
import { WebPagination } from "../pagination";
import "./hub.css";

const heroAssets={moto:"hero/moto-hero.webp",velo:"hero/velo-hero.webp","atv-ssv":"hero/atv-ssv-hero.webp",snow:"hero/snow-hero.webp",marine:"hero/marine-hero.webp"} as const;
const icons={moto:Compass,velo:Bike,"atv-ssv":Mountain,snow:Snowflake,marine:Waves};
const privacyHref=shop+"/politica-de-confidentialitate-gdpr";
const captchaKey=()=>process.env.RECAPTCHA_SITE_KEY??process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY??"";

export function Button({href,children,primary=false}:{href:string;children:ReactNode;primary?:boolean}) {
  return <Link className={"ah-button"+(primary?" ah-primary":"")} href={href}>{children}<ArrowRight aria-hidden="true"/></Link>;
}
export function Section({title,href,link,children}:{title:string;href?:string;link?:string;children:ReactNode}) {
  return <section className="ah-section"><div className="ah-heading"><h2>{title}</h2>
    {href&&<Link href={href}>{link??"Vezi toate"} <ArrowRight aria-hidden="true"/></Link>}</div>{children}</section>;
}
export function Hero({eyebrow,title,summary,image,children,compact=false}:{eyebrow:string;title:string;summary:string;image?:string;children?:ReactNode;compact?:boolean}) {
  return <header className={"ah-hero"+(compact?" ah-hero-compact":"")} style={image?{backgroundImage:`linear-gradient(90deg, #0b1016 0%, #0b1016d9 22%, #0b101631 68%), linear-gradient(0deg,#0b1016,transparent 42%), url(${JSON.stringify(image)})`}:undefined}>
    <div className="ah-shell ah-hero-content"><p className="ah-kicker">{eyebrow}</p><h1>{title}</h1><p>{summary}</p>
      {children&&<div className="ah-actions">{children}</div>}</div>
  </header>;
}
function money(amount: number,currency: string) {
  try { return new Intl.NumberFormat("ro-RO",{style:"currency",currency}).format(amount/100); }
  catch { return undefined; }
}
function experiencePrice(details: Record<string,unknown>) {
  if (details.pricing==="free") return "Gratuit";
  if (details.pricing==="on_request") return "Preț la cerere";
  if (details.pricing!=="indicative" || !details.indicativePrice || typeof details.indicativePrice!=="object") return;
  const price=details.indicativePrice as {amountMinor?:unknown;currency?:unknown};
  if (typeof price.amountMinor==="number"&&typeof price.currency==="string") {
    const value=money(price.amountMinor,price.currency);
    return value?"Preț orientativ "+value:undefined;
  }
}
function mediaImage(item:PublicAdventureCard) { return item.hero?mediaHref(item.hero):undefined; }
function Cover({item}:{item:PublicAdventureCard}) {
  const image=mediaImage(item);
  return image?<div className="ah-cover" role={item.hero?.alt?"img":undefined} aria-label={item.hero?.alt??undefined} style={{backgroundImage:`url(${JSON.stringify(image)})`}}>
  </div>:<div className="ah-cover ah-placeholder" aria-hidden="true"><Mountain/></div>;
}
export function Card({item,dominant=false,compact=false}:{item:PublicAdventureCard;dominant?:boolean;compact?:boolean}) {
  if (item.kind === "destination" && !item.isDemo) return <DestinationCard item={item} heading="h3"/>;
  const d=item.details;
  const price=item.kind==="experience"?experiencePrice(d):undefined;
  const Icon=item.kind==="destination"?MapPin:item.kind==="route"?Map:Users;
  const card = <Link href={detailHref(item.kind,item.slug)} className={"ah-card"+(dominant?" ah-card-lead":"")+(compact?" ah-card-compact":"")}>
    <Cover item={item}/><div className="ah-card-body"><span className="ah-tag"><Icon aria-hidden="true"/>{item.kind === "route" && item.editorialConcept ? "Idee de tură" : adventureKinds[item.kind]}</span>
      <h3>{item.title}</h3>
      {(typeof d.region==="string"||typeof d.distanceMeters==="number"||typeof d.durationMinutes==="number")&&<div className="ah-meta">
        {typeof d.region==="string"&&<span><MapPin/>{d.region}</span>}
        {typeof d.distanceMeters==="number"&&<span><Map/>{(d.distanceMeters/1000).toLocaleString("ro-RO")} km</span>}
        {typeof d.durationMinutes==="number"&&<span><Clock3/>{d.durationMinutes} min</span>}
      </div>}
      <p>{item.summary}</p>{price&&<strong className="ah-price">{price}</strong>}<span className="ah-card-link">{item.kind==="route"?"Detalii traseu":"Explorează"}<ArrowRight/></span></div>
  </Link>;
  return item.kind === "route" && !item.isDemo
    ? <div className="ah-card-bookmark-wrap">{card}<RouteBookmark id={item.id} title={item.title} className="site-action ah-card-bookmark"/></div>
    : card;
}
function Universes({selected,compact=false,browse=false}:{selected?:UniverseId;compact?:boolean;browse?:boolean}) {
  return <nav className={"ah-universes"+(compact?" ah-universes-compact":"")} id="universuri" aria-label="Universurile EST BIKE">
    {compact&&<Link className={"ah-universe"+(!selected?" is-active":"")} href={browseHref()}><Compass/><strong>Toate universurile</strong></Link>}
    {universes.map(item=>{
      const Icon=icons[item.slug];
      return <Link key={item.slug} href={browse?browseHref({universe:item.slug}):item.slug==="snow"?"/descopera/trasee-snow":"/adventure-hub?universe="+item.slug}
        className={"ah-universe"+(selected===item.slug?" is-active":"")} aria-current={selected===item.slug?"page":undefined}>
        <Icon aria-hidden="true"/><strong>{adventureUniverseNames[item.slug]}</strong>{!compact&&<span>{adventureUniverseDetails[item.slug]}</span>}
      </Link>;
    })}
  </nav>;
}

function Empty({unavailable,children}:{unavailable?:boolean;children:ReactNode}) {
  return <div className="ah-panel ah-empty" role={unavailable?"status":undefined}>
    <Compass aria-hidden="true"/><p>{unavailable?"Conținutul Adventure Hub este temporar indisponibil.":children}</p>
  </div>;
}

export async function AdventureLanding({universe,scoped=false}:{universe?:UniverseId;scoped?:boolean}) {
  const result=await adventureRead(client=>client.landing({universe,limit:6,sort:"featured"}));
  const data=result.data;
  const demo=data?.destinations.items.some(item=>item.isDemo) ?? localAdventurePreview();
  const winter=universe==="snow";
  const local=scoped&&winter;
  const experiences=data?.experiences.items??[];
  const upcoming=experiences[0];
  const destination=data?.destinations.items[0];
  return <main className="ah" id="continut">
    <Hero eyebrow={demo?"Previzualizare demonstrativă":local?"Universul SNOW":"EST BIKE"} title={local?"Trasee & experiențe SNOW":"Adventure Hub"}
      summary={local?"Descoperă destinații de iarnă, trasee documentate și experiențe cu snowmobilul. Găsește informațiile și echipamentul pentru următoarea ieșire.":
        "Destinații, trasee și experiențe pe două, patru sau mai multe roți, pe zăpadă sau pe apă. Inspiră-te și planifică următoarea aventură."}
      image={asset(universe?heroAssets[universe]:"hero/adventure-hub-hero.webp")}>
      <Button primary href={upcoming?detailHref(upcoming.kind,upcoming.slug):browseHref({kind:"experience",universe})}>
        {local&&upcoming?"Vezi experiența":"Explorează experiențele"}
      </Button>
      {!local&&<Button href={queryHref(ridePath,{universe})}>Ride Together</Button>}
      <Button href={local?"/snow":"#universuri"}>{local?"Descoperă universul SNOW":"Descoperă universurile"}</Button>
      {destination&&!local&&<Link href={detailHref("destination",destination.slug)} className="ah-next"><MapPin/><span>Următoarea descoperire<strong>{destination.title}</strong></span><ArrowRight/></Link>}
    </Hero>
    {!local&&<AdventureHub title="Articole & Ghiduri" universe={universe}/>}
    <div className="ah-shell ah-stack">
      {local?<div className="ah-values">{[[Compass,"Destinații de iarnă"],[Map,demo?"Trasee demonstrative":"Trasee verificate"],[Users,"Experiențe ghidate"],[ShieldCheck,"Echipament de sezon"]].map(([Symbol,title])=>{
        const Icon=Symbol as typeof Compass;
        return <div key={String(title)}><Icon/>{String(title)}</div>;
      })}</div>:<Universes selected={universe}/>}
      <Section title={local?"Destinații de explorat":"Destinații recomandate"} href={destinationIndexHref({ universe })} link="Vezi toate destinațiile">
        {data?.destinations.items.length?<div className="ah-grid ah-grid-four">{data.destinations.items.slice(0,4).map(item=><Card key={item.id} item={item}/>)}</div>:
          <Empty unavailable={result.unavailable}>Destinațiile apar aici după publicare.</Empty>}
      </Section>
      <div className={local?"ah-snow-feature":"ah-stack"}>
        <Section title={local?"Experiență recomandată":"Experiențe"} href={browseHref({kind:"experience",universe})} link="Vezi toate experiențele">
          {upcoming?<div className="ah-feature"><Card item={upcoming} dominant/><div className="ah-stack">
            {experiences.slice(1,4).map(item=><Card key={item.id} item={item} compact/>)}</div></div>:
            <Empty unavailable={result.unavailable}>Nu sunt experiențe publicate pentru această selecție. Te poți înscrie pe lista de interes.</Empty>}
        </Section>
        {local&&!demo&&<section className="ah-panel"><h2>Trasee verificate</h2><p>Traseele sunt disponibile când versiunea curentă și dovezile de acces sunt validate.</p>
          <Button href={browseHref({kind:"route",universe})}>Vezi traseele SNOW</Button></section>}
      </div>
      {(!local||demo)&&<div className="ah-feature">
        <Section title={demo?"Trasee demonstrative":"Trasee verificate"} href={browseHref({kind:"route",universe})} link="Vezi toate traseele">
          {data?.routes.items.length?<div className="ah-grid">{data.routes.items.slice(0,2).map(item=><Card key={item.id} item={item} compact/>)}</div>:
            <Empty unavailable={result.unavailable}>Traseele apar aici după verificarea accesului.</Empty>}
        </Section>
        <div className="ah-panel ah-promo" style={{backgroundImage:`linear-gradient(90deg,#11171cf5,#11171c45),url(${asset("hero/build-your-kit-hero.webp")})`}}>
          <h2>Echipează-te pentru aventură</h2><p>Echipament și accesorii pentru următoarea ieșire.</p><Button primary href="/echipamente">Descoperă echipamentul</Button>
        </div>
      </div>}
      <div className="ah-grid ah-grid-two">
        {!local&&<div className="ah-panel ah-promo" style={{backgroundImage:`linear-gradient(90deg,#11171cf5,#11171c45),url(${asset("services/service-experience-banner.webp")})`}}>
          <h2><Wrench/>Pregătește-ți vehiculul</h2><p>Verificări și service pentru următoarea aventură.</p><Button href="/service">Vezi serviciile</Button></div>}
        <div className="ah-panel ah-promo" style={{backgroundImage:`linear-gradient(90deg,#11171cf5,#11171c45),url(${asset("club/adventure-club-hero.webp")})`}}>
          <h2><Users/>Adventure Club</h2><p>Descoperă comunitatea EST BIKE Adventure.</p><Button href="/adventure-club">Explorează clubul</Button></div>
        {local&&!demo&&<Button primary href="#solicitare">Anunță-mă când apar experiențe</Button>}
      </div>
      {!demo&&<AdventureEnquiryForm context={{kind:"interest"}} captchaKey={captchaKey()} privacyHref={privacyHref}/>}
      <div className="ah-actions"><Button href="/adventure-hub/articole">Adventure Journal</Button>
        <Button href="/adventure-hub/adventure-365">Adventure 365</Button>{(local||demo)&&<Button href="/evenimente">Ride Together</Button>}<Button href="/adventure-map">Adventure Map</Button></div>
    </div>
  </main>;
}

export async function AdventureBrowse({raw}:{raw:Record<string,string|string[]|undefined>}) {
  const {filters,state,view,page,limit}=adventureFilters(raw);
  const mapQuery = new URLSearchParams();
  if (state.universe) mapQuery.set("univers",state.universe);
  if (state.destination) mapQuery.set("destinatie", state.destination);
  if (state.kind === "route" || state.kind === "destination" || state.kind === "experience") mapQuery.set("tip",state.kind);
  const mapPath = "/adventure-map" + (mapQuery.size ? "?" + mapQuery : "");
  if (view==="map") redirect(mapPath);
  const [result, place] = await Promise.all([
    adventureRead(client=>client.browse(filters)),
    state.destination ? adventureRead(client=>client.detail("destination", state.destination!)) : undefined,
  ]);
  const matches=result.data;
  const total=matches?.total??0;
  const set=(change:Record<string,string|undefined>)=>browseHref({...state,page:String(page),...change});
  return <main className="ah" id="continut">
    <Hero compact eyebrow="Adventure Hub" title="Trasee & experiențe"
      summary={place?.data ? `Explorează traseele asociate destinației ${place.data.title}.` : "Descoperă destinații, trasee și experiențe organizate în toate universurile EST BIKE."}
      image={asset(filters.universe?heroAssets[filters.universe]:"hero/adventure-hub-hero.webp")}/>
    <div className="ah-shell ah-stack">
      <Universes selected={filters.universe} compact browse/>
      <div className="ah-browse">
        <form className="ah-panel ah-filters" action="/adventure-hub/exploreaza">
          <h2>Filtrează explorarea</h2>
          <label><span>Caută</span><span className="ah-search"><Search/><input name="q" type="search" defaultValue={state.q} placeholder="Destinații, trasee, experiențe"/></span></label>
          <label>Univers<select name="universe" defaultValue={state.universe??""}><option value="">Toate universurile</option>
            {universes.map(item=><option key={item.slug} value={item.slug}>{adventureUniverseNames[item.slug]}</option>)}</select></label>
          <label>Conținut<select name="kind" defaultValue={state.kind??""}><option value="">Toate tipurile</option>
            {Object.entries(adventureKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <label>Activitate<input name="activity" defaultValue={state.activity}/></label>
          <label>Regiune<input name="region" defaultValue={state.region}/></label>
          <label>Dificultate<input name="difficulty" defaultValue={state.difficulty}/></label>
          <label>Sortare<select name="sort" defaultValue={state.sort}><option value="featured">Recomandate</option><option value="updated">Actualizate recent</option><option value="title">Denumire</option></select></label>
          <label>Rezultate pe pagină<select name="limit" defaultValue={state.limit}>{[12,24,48].map(size=><option key={size}>{size}</option>)}</select></label>
          <input type="hidden" name="view" value={view}/>
          {state.destination && <input type="hidden" name="destination" value={state.destination}/>}
          {place?.data && <Link href={detailHref("destination", place.data.slug)}>{place.data.title}</Link>}
          <button className="ah-button ah-primary">Aplică filtrele<ArrowRight/></button><Link href={browseHref()}>Resetează filtrele</Link>
        </form>
        <div className="ah-stack">
          <div className="ah-results-bar">
            <p aria-live="polite">{matches?total.toLocaleString("ro-RO")+" rezultate":"Rezultate"}</p>
            <nav aria-label="Mod de afișare" className="ah-actions">
              {([["cards","Carduri",Compass],["list","Listă",List],["map","Hartă",Map]] as const).map(([key,label,Icon])=>
                <Link className={"ah-button"+(view===key?" ah-primary":"")} href={key==="map"?mapPath:set({view:key,page:undefined})} aria-current={view===key?"page":undefined} key={key}>
                  <Icon/>{label}</Link>)}
            </nav>
          </div>
          {!matches?.items.length?<Empty unavailable={result.unavailable}>Nu există rezultate pentru filtrele selectate.</Empty>:
            <div className={view==="list"?"ah-list":"ah-grid ah-grid-three"}>{matches.items.map(item=><Card key={item.id} item={item} compact={view==="list"}/>)}</div>}
          {matches && <WebPagination label="Paginare rezultate" page={page} pageSize={limit} total={total}
            href={value => set({ page:String(value) })}/>}
        </div>
      </div>
    </div>
  </main>;
}

function Gallery({item}:{item:PublicAdventureRecord}) {
  const images=item.media.filter(media=>media.role==="gallery");
  if (!images.length) return null;
  return <Section title="Galerie"><div className="ah-grid ah-grid-four">{images.map(media=>
    <figure className="ah-card" key={media.id}><a href={mediaHref(media)} className="ah-cover" aria-label={media.alt??media.caption??"Deschide imaginea"}
      style={{backgroundImage:`url(${JSON.stringify(mediaHref(media))})`}}/>
      {(media.caption||media.credit)&&<figcaption>{[media.caption,media.credit].filter(Boolean).join(" · ")}</figcaption>}</figure>)}</div></Section>;
}

function Details({item}:{item:PublicAdventureRecord}) {
  const blocks=item.blocks;
  return <>{blocks.length>0&&<Section title={item.kind==="destination"?"Povestea regiunii":item.kind==="experience"?"Ce vei face":"Informații practice"}>
    <div className="ah-grid ah-grid-two">{blocks.map((block,index)=><article className="ah-panel" key={index}>
      {block.heading&&<h3>{block.heading}</h3>}<p className="ah-editorial">{block.text}</p>
    </article>)}</div>
    {item.media.filter(media=>media.role==="video"&&media.reference).map(media=><Button key={media.id} href={media.reference!}>{media.caption??"Vezi materialul video"}</Button>)}
  </Section>}</>;
}
export function Recommendations({item}:{item:PublicAdventureRecord}) {
  const byTarget=(vehicle:boolean)=>item.recommendations.filter(row=>(row.target==="vehicle"||row.target==="configuration")===vehicle);
  return <>{[false,true].map(vehicle=>{
    const rows=byTarget(vehicle);
    if (!rows.length) return null;
    return <Section key={String(vehicle)} title={vehicle?"Vehicule recomandate":"Echipament recomandat"}><div className="ah-grid ah-grid-four">{rows.map(row=>{
      const href=row.demoProduct?undefined:vehicle&&row.slug&&row.manufacturerSlug?"/vehicule/"+row.manufacturerSlug+"/"+row.slug:
        !vehicle&&row.target!=="category"&&row.slug?"/produse/"+row.slug:undefined;
      return <article className="ah-panel" key={row.id}>
        {row.demoProduct?.image&&<div className="ah-equipment-photo" role="img" aria-label={row.demoProduct.alt??row.title}
          style={{backgroundImage:`url(${JSON.stringify(asset(row.demoProduct.image))})`}}/>}
        <h3>{row.title}</h3>
        {row.demoProduct&&<p>Referință editorială · Produs demonstrativ</p>}
        {row.demoProduct?.priceMinor!=null&&row.demoProduct.currency&&<p>{money(row.demoProduct.priceMinor,row.demoProduct.currency)} · Preț demo</p>}
        {(row.variant||row.configuration)&&<p>{row.variant??row.configuration}</p>}{row.notes&&<p>{row.notes}</p>}
        {href&&<Button href={href}>Vezi în catalog</Button>}</article>;
    })}</div></Section>;
  })}</>;
}

export function Related({item}:{item:PublicAdventureRecord}) {
  return <>{(["route","experience","destination","article","season"] as const).map(kind=>{
    const links=item.related.filter(row=>row.kind===kind);
    return links.length>0&&<Section key={kind} title={{route:"Trasee asociate",experience:"Experiențe asociate",destination:"Destinații de explorat",article:"Continuă lectura",season:"Colecții Adventure 365"}[kind]}
      href={browseHref({kind,universe:item.universes[0]})}><div className="ah-grid ah-grid-three">{links.map((row,index)=><Link
      className="ah-panel ah-related" key={row.slug+index} href={detailHref(row.kind,row.slug)}>{row.title}<ArrowRight/></Link>)}</div></Section>;
  })}</>;
}

function ExperienceDetail({item,sessions,unavailable}:{item:PublicAdventureRecord;sessions:PublicAdventureSession[];unavailable?:boolean}) {
  const d=item.details;
  const mode=d.mode==="participation"?"participation":d.mode==="interest"?"interest":d.mode==="external"?"external":"information";
  const participation=sessions.filter(session=>session.acceptingRequests);
  const conditions=[["Pentru cine este",d.eligibility],["Siguranță",d.safety],["Anulare",d.cancellation],["Program",d.schedule],
    ["Nivel de participare",d.participationLevel],["Vârsta minimă",d.minimumAge],["Durata",typeof d.durationMinutes==="number"?d.durationMinutes+" min":undefined],
    ["Număr maxim de participanți",d.maximumParticipants],["Tarif",experiencePrice(d)],
    ...([["Echipament inclus",d.equipmentIncluded],["Vehicul inclus",d.vehicleIncluded],["Ghid inclus",d.guideIncluded]] as const)
      .filter(([,value])=>value===true).map(([label])=>[label,"Da"]),
  ].filter(([,value])=>value!=null);
  return <div className="ah-experience-layout">
    <div className="ah-stack">
      {(item.organiser||conditions.length>0)&&<section className="ah-panel"><h2>{item.organiser?"Organizator":"Detalii"}</h2>{item.organiser&&<p>{item.organiser.name}</p>}
        {conditions.length>0&&<dl className="ah-facts">{conditions.map(([label,value])=><div key={String(label)}><dt>{String(label)}</dt><dd>{String(value)}</dd></div>)}</dl>}
      </section>}
      <Section title={item.isDemo?"Sesiuni demonstrative":"Sesiuni disponibile"}>{sessions.length?<div className="ah-grid ah-grid-two">{sessions.map(session=><article className="ah-panel" key={session.id}>
        <h3><CalendarDays/>{roDate(session.startsAt,session.timezone)}</h3><p>{session.isDemo?sessionState[session.status]:session.acceptingRequests?session.available+" locuri disponibile":
          session.status==="full"?"Capacitate completă":"Înscrierile nu sunt deschise"}</p>
        {session.priceMinor!==null&&session.currency&&<p className="ah-price">{money(session.priceMinor,session.currency)}{session.isDemo&&" · Tarif demonstrativ"}</p>}</article>)}</div>:
        <Empty unavailable={unavailable}>Nu sunt date confirmate momentan.</Empty>}</Section>
    </div>
    {item.isDemo?<section className="ah-panel" id="solicitare"><h2>Participare demonstrativă</h2><p>Calendarul prezintă exemple de sesiuni și capacitate.</p><Button href="/evenimente">Vezi calendarul Ride Together</Button></section>:mode==="external"?<section className="ah-panel" id="solicitare"><h2>Contactează organizatorul</h2>
      {item.organiser?.contact&&<p>{item.organiser.contact}</p>}{item.organiser?.website&&<Button href={item.organiser.website}>Site-ul organizatorului</Button>}</section>:
      <AdventureEnquiryForm context={{kind:mode,contentId:item.id}} sessions={participation} captchaKey={captchaKey()} privacyHref={privacyHref}/>}
  </div>;
}

export async function AdventureDetail({item}:{item:PublicAdventureRecord}) {
  if (item.isDemo && !localAdventurePreview()) return <AdventureUnavailable/>;
  if (item.kind==="route"&&!item.isDemo) {
    const universe=item.universes[0];
    const fallbackImage=asset(universe?heroAssets[universe]:"hero/adventure-hub-hero.webp");
    return <RouteFeature item={item} fallbackImage={fallbackImage}>{item.recommendations.length>0&&
      <div className="ah rf-recommendations"><Recommendations item={item}/></div>}</RouteFeature>;
  }
  const operational=item.kind==="experience"&&!item.editorialConcept;
  const sessionResult=operational?await adventureRead(client=>client.sessions({experienceId:item.id,limit:100})):undefined;
  if(item.kind==="experience"&&!item.isDemo) return <ExperienceFeature item={item}>
    {operational&&item.organiser&&<div className="ah"><ExperienceDetail item={item} sessions={sessionResult?.data?.items??[]} unavailable={sessionResult?.unavailable}/></div>}
    {item.recommendations.length>0&&<Recommendations item={item}/>}
  </ExperienceFeature>;
  const points=Array.isArray(item.details.points)?item.details.points.filter((row):row is {name:string;description?:string}=>
    !!row&&typeof row==="object"&&typeof row.name==="string"):[];
  const velo=item.universes.includes("velo")&&(item.kind==="route"||item.kind==="experience");
  const overviewHref=velo?"/descopera/trasee-velo":browseHref({kind:item.kind,universe:item.universes[0]});
  const mapKind = item.kind === "destination" || item.kind === "experience" ? item.kind : undefined;
  const contextMap = !item.isDemo && mapKind && (item.position || item.linkedDestinations?.some(destination => destination.position) || points.length)
    ? mapEntryHref(mapKind,item.slug) : undefined;
  const pointLinks=points.length?points:item.editorialConcept?(item.linkedDestinations??[]).flatMap(destination=>destination.points):[];
  return <main className={"ah"+(velo?" ah-velo-detail":"")} id="continut">
    <nav className="ah-shell ah-breadcrumb" aria-label="Navigare"><Link href="/adventure-hub">Adventure Hub</Link><span>/</span>
      <Link href={overviewHref}>{velo?"Trasee & experiențe VELO":adventureKinds[item.kind]}</Link><span>/</span><span>{item.title}</span></nav>
    <Hero compact={!velo} eyebrow={item.isDemo?adventureKinds[item.kind]+" · Demonstrație":item.editorialConcept?(item.kind==="route"?"Idee de tură":"Propunere de experiență"):item.kind==="route"&&item.geometry?"Traseu verificat":adventureKinds[item.kind]} title={item.title} summary={item.summary}
      image={mediaImage(item)??(!item.isDemo?asset(item.universes[0]?heroAssets[item.universes[0]]:"hero/adventure-hub-hero.webp"):undefined)}>
      {operational&&<Button primary href="#solicitare">{item.isDemo?"Vezi detaliile sesiunilor":item.details.mode==="participation"?"Solicită participarea":"Detalii și contact"}</Button>}
      {item.kind==="destination"&&<Button primary href="#explorare">Explorează destinația</Button>}
      {contextMap&&<Button href={contextMap}>Vezi pe hartă</Button>}
    </Hero>
    <div className="ah-shell ah-stack" id="explorare">
      {item.kind==="route"&&(item.isDemo?<section className="ah-panel"><h2>Traseu demonstrativ</h2>
        <p>Itinerar fictiv. Punctul afișat pe hartă identifică destinația asociată.</p>
        <Button href="/adventure-map?tip=route">Vezi reperele pe Adventure Map</Button>
      </section>:<RouteOverview item={item}/>)}
      {operational&&<ExperienceDetail item={item} sessions={sessionResult?.data?.items??[]} unavailable={sessionResult?.unavailable}/>}
      {item.kind==="experience"&&item.editorialConcept&&typeof item.details.durationMinutes==="number"&&<section className="ah-panel">
        <h2>Durată propusă</h2><p>{item.details.durationMinutes>=1440&&item.details.durationMinutes%1440===0?
          item.details.durationMinutes/1440+" zile":item.details.durationMinutes+" min"}</p>
      </section>}
      <Details item={item}/><Gallery item={item}/>
      {pointLinks.length>0&&<Section title="Puncte de interes"><div className="ah-grid ah-grid-four">{pointLinks.map((point,index)=>
        <article className="ah-panel" key={index}><h3><MapPin/>{point.name}</h3>{point.description&&<p>{point.description}</p>}</article>
      )}</div></Section>}
      <Related item={item}/><Recommendations item={item}/>
      {(item.kind==="route"||item.editorialConcept&&item.kind==="experience")&&!item.isDemo&&<AdventurePreparation item={item}/>}
      <AdventureGuides item={item}/>
      {item.isDemo&&<div className="ah-actions"><Button href={kitHref({univers:item.universes[0],sursa:"adventure_hub"})}>Configurează echipamentul</Button>
        <Button href="/adventure-map">Adventure Map</Button></div>}
      {item.kind==="destination"&&!item.isDemo&&<AdventureEnquiryForm context={{kind:"interest",contentId:item.id}} captchaKey={captchaKey()} privacyHref={privacyHref}/>}
    </div>
  </main>;
}

export function AdventureUnavailable() {
  return <main className="ah" id="continut"><div className="ah-shell ah-stack"><Empty unavailable>Conținut indisponibil</Empty>
    <Button href="/adventure-hub">Înapoi la Adventure Hub</Button></div></main>;
}
