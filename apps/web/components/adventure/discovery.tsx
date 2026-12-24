import Link from "next/link";
import type { PublicAdventureRecord, PublicAdventureSession } from "../../../../packages/api-client/adventure";
import { adventureSeasons, universeHref, universes, type UniverseId } from "../../lib/adventure";
import { adventureRead, adventureUniverseNames, detailHref, mediaHref, roDate, sessionState } from "../../lib/adventure-hub";
import { editorialHref, seasonPath } from "../../lib/editorial/links";
import { ArrowLink, Photo } from "../visuals";
import { HubHero } from "../hub/discovery";
import { AdventureEditorialCard } from "../editorial";
import { Card, Recommendations, Related } from "./hub";

export function AdventureEvents({items}:{items:PublicAdventureSession[]}) {
  return <ul className="adventure-event-list">{items.map(item=><li className="ah-panel" key={item.id}>
    <div className="adventure-event-photo">{item.hero&&<Photo src={mediaHref(item.hero)} alt={item.hero.alt??""} sizes="(max-width: 640px) 94vw, 33vw"/>}</div>
    <time dateTime={item.startsAt}>{roDate(item.startsAt,item.timezone)}</time>
    <h3><Link href={detailHref("experience",item.slug)+"#solicitare"}>{item.title}</Link></h3>
    <p>{sessionState[item.status]}{item.status==="open"&&` · ${item.available} locuri în scenariu`}</p>
    <ArrowLink href={detailHref("experience",item.slug)}>Vezi experiența</ArrowLink>
  </li>)}</ul>;
}

export async function AdventureSchedule({universe}:{universe?:UniverseId}) {
  const result=await adventureRead(client=>client.sessions({events:"true",universe,limit:48}));
  return <main className="hub-page hub-listing ah" id="continut">
    <HubHero compact title="Ride Together" image="community/ride-together.webp" description="Calendar demonstrativ de ture, ateliere și întâlniri de comunitate."/>
    <div className="hub-shell ah-stack">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href="/adventure-hub">Adventure Hub</Link><span>Evenimente</span></nav>
      <nav className="hub-category-nav" aria-label="Universuri">
        {[undefined,...universes.map(item=>item.slug)].map(item=><Link key={item??"toate"} aria-current={item===universe?"page":undefined}
          href={editorialHref("/evenimente",{universe:item})}>{item?adventureUniverseNames[item]:"Toate universurile"}</Link>)}
      </nav>
      <h2>Calendar de evenimente</h2>
      <p role="status">{result.data?`${result.data.total} evenimente demonstrative`:"Calendarul este temporar indisponibil."}</p>
      {result.data?.items.length?<AdventureEvents items={result.data.items}/>:null}
      <ArrowLink href="/adventure-club">Explorează Adventure Club</ArrowLink>
    </div>
  </main>;
}

export async function AdventureSeason({item}:{item:PublicAdventureRecord}) {
  const picks=item.related.filter(link=>["destination","experience","article"].includes(link.kind));
  const [records,schedule]=await Promise.all([
    adventureRead(client=>Promise.all(picks.map(pick=>client.detail(pick.kind,pick.slug)))),
    adventureRead(client=>client.sessions({events:"true",limit:48})),
  ]);
  const linked=records.data??[];
  const experiences=new Set(linked.filter(record=>record.kind==="experience").map(record=>record.id));
  const months:Record<string,number[]>={primavara:[3,4,5],vara:[6,7,8],toamna:[9,10,11],iarna:[12,1,2]};
  const events=schedule.data?.items.filter(session=>experiences.has(session.experienceId)
    && months[item.slug]?.includes(new Date(session.startsAt).getUTCMonth()+1))??[];
  return <main className="hub-page hub-listing hub-season ah" id="continut">
    <HubHero compact title={item.title} imageSrc={item.hero?mediaHref(item.hero):undefined} description={item.summary}/>
    <div className="hub-shell ah-stack">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href="/adventure-hub">Adventure Hub</Link>
        <Link href={seasonPath()}>Adventure 365</Link><span>{item.title}</span></nav>
      <nav aria-label="Anotimpuri" className="hub-category-nav">{adventureSeasons.map(season=><Link key={season.slug}
        href={seasonPath(season.slug)} aria-current={item.slug===season.slug?"page":undefined}>{season.title}</Link>)}</nav>
      <section className="hub-related"><h2 className="eyebrow">Universuri de sezon</h2>
        <div className="hub-season-universes">{item.universes.map(universe=><div key={universe}><h3>
          <Link href={universeHref(universe)}>{adventureUniverseNames[universe]}</Link></h3>
          <ArrowLink href={editorialHref("/adventure-map",{universe})}>Explorează pe hartă</ArrowLink>
        </div>)}</div>
      </section>
      <section className="hub-related"><h2 className="eyebrow">De citit în acest sezon</h2>
        <div className="hub-article-grid">{linked.filter(record=>record.kind==="article").map(record=><AdventureEditorialCard key={record.id} item={record}/>)}</div>
      </section>
      <section className="hub-related"><h2 className="eyebrow">Destinații și experiențe recomandate</h2>
        <div className="ah-grid ah-grid-three">{linked.filter(record=>record.kind!=="article").map(record=><Card key={record.id} item={record}/>)}</div>
      </section>
      <Recommendations item={item}/>
      <section className="hub-related hub-season-events"><h2 className="eyebrow">Evenimente de sezon</h2>
        <AdventureEvents items={events}/><ArrowLink href="/evenimente">Calendar Ride Together</ArrowLink></section>
    </div>
  </main>;
}

export function AdventureArticle({item}:{item:PublicAdventureRecord}) {
  return <main id="continut" className="hub-page hub-article">
    <div className="hub-shell">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală">
        <Link href="/adventure-hub">Adventure Hub</Link><Link href="/adventure-hub/articole">Articole</Link><span>{item.title}</span>
      </nav>
      <header className="hub-article-header">
        <div className="hub-article-badges"><span className="editorial-badge">{String(item.details.category??"Articol")}</span>
          <span>Articol demonstrativ</span></div>
        <h1>{item.title}</h1><p>{item.summary}</p>
        <div className="hub-article-byline"><span>Redacția EST BIKE</span><span>{String(item.details.minutes)} min citire</span></div>
      </header>
      {item.hero&&<figure className="hub-article-figure"><div><Photo src={mediaHref(item.hero)} alt={item.hero.alt??""} sizes="94vw" preload/></div>
        <figcaption>{item.hero.caption}</figcaption></figure>}
      <div className="hub-article-columns">
        <article className="hub-article-prose">{item.blocks.map((part,index)=><section key={index} id={`sectiune-${index+1}`}>
          <h2>{part.heading}</h2><p>{part.text}</p></section>)}</article>
        <aside className="hub-article-sidebar"><nav aria-label="Cuprins"><h2>Cuprins</h2><ul>
          {item.blocks.map((part,index)=><li key={index}><a href={`#sectiune-${index+1}`}>{part.heading}</a></li>)}
        </ul></nav></aside>
      </div>
      <Related item={item}/><Recommendations item={item}/>
    </div>
  </main>;
}
