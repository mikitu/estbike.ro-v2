import Link from "next/link";
import { ArrowDown, ArrowRight, Mountain, Ticket, Trophy, UserRound } from "lucide-react";
import { adventureRead, detailHref, localAdventurePreview, mediaHref, sessionState } from "../../lib/adventure-hub";
import { universes, type UniverseId } from "../../lib/adventure";
import { closingPillars, communityGallery, membershipBenefits, rewardExamples, valuePropositions } from "../../lib/club/content";
import { clubHref } from "../../lib/club/navigation";
import { demoEvents, previewEventHref } from "../../lib/editorial/discovery";
import { editorialHref, journalPath } from "../../lib/editorial/links";
import { ArrowLink, Photo } from "../visuals";
import { ClubActivationPanel, ClubBenefitLink, ClubJoinAction, ClubViewEvent } from "./club-actions";

export const clubHeroImage="club/adventure-club-hero.webp";
const eventPhotos:Record<UniverseId,string>={moto:"hero/manufacturers-directory-hero.webp",velo:"disciplines/velo-mtb.webp","atv-ssv":"disciplines/atv-recreational.webp",snow:"disciplines/snow-snowmobile.webp",marine:"disciplines/marine-boats.webp"};
const eventCalendar=new Intl.DateTimeFormat("ro-RO",{day:"numeric",month:"short",timeZone:"UTC"});

function ClubTitle({children,id}:{children:React.ReactNode;id?:string}){
  return <h2 id={id} className="club-section-title">{children}</h2>;
}

function ClubHero({source}:{source?:string}){
  return <section className="club-hero">
    <Photo file={clubHeroImage} alt="Ilustrație cu patru pasionați de aventură în jurul focului, la apus, lângă o motocicletă și un cort" sizes="(max-width: 640px) 1100px, 100vw" preload />
    <div className="club-wrap club-hero-copy">
      <h1>Adventure Club</h1>
      <p className="club-lead">Mai mult decât o pasiune. O comunitate.</p>
      <p>Alătură-te pasionaților de aventură, participă la experiențe memorabile, acumulează puncte și descoperă beneficii exclusive.</p>
      <div className="club-actions">
        <ClubJoinAction source={source} />
        <Link href="#cum-functioneaza" className="club-button club-outline"><ArrowDown aria-hidden="true" />Vezi cum funcționează</Link>
      </div>
      <small className="club-hero-note">Program demonstrativ</small>
    </div>
  </section>;
}

export function CommunityGallery({all=false,universe}:{all?:boolean;universe?:UniverseId}){
  const entries=universe?communityGallery.filter(item=>item.universe===universe):all?communityGallery:communityGallery.slice(0,4);
  return <ul className="club-gallery">
    {entries.map(item=><li key={item.universe} data-universe={item.universe}><Link href={editorialHref(journalPath,{universe:item.universe})} aria-label={item.title+" · vezi articolele"}><Photo file={item.photo} alt={item.title+" · fotografie ilustrativă"} sizes="(max-width:640px) 40vw, 16vw" /></Link></li>)}
  </ul>;
}

async function ClubUpcomingEvents({universe}:{universe?:UniverseId}){
  if (localAdventurePreview()) {
    const result=await adventureRead(client=>client.sessions({events:"true",universe,status:"open",from:new Date().toISOString(),limit:3}));
    return <section className="club-events-section">
      <header><ClubTitle>Evenimente în curând</ClubTitle><ArrowLink href={editorialHref("/evenimente",{universe})}>Vezi toate evenimentele</ArrowLink></header>
      <p className="club-caption">Calendar demonstrativ Ride Together.</p>
      {result.data?.items.length?<ul className="club-event-grid">{result.data.items.map(item=><li key={item.id}>
        <Link href={detailHref("experience",item.slug)}>
          <div className="club-event-photo">{item.hero&&<Photo src={mediaHref(item.hero)} alt={item.hero.alt??""} sizes="(max-width:640px) 45vw,18vw"/>}
            <time dateTime={item.startsAt}>{eventCalendar.format(new Date(item.startsAt))}</time></div>
          <div className="club-event-copy"><h3>{item.title}</h3><p>{sessionState[item.status]}</p></div>
        </Link></li>)}</ul>:<p className="club-empty">Nu sunt sesiuni viitoare disponibile pentru această selecție.</p>}
    </section>;
  }
  const today=new Date().toISOString().slice(0,10);
  const upcoming=demoEvents.filter(item=>item.date>=today&&(!universe||item.universes.includes(universe))).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
  return <section className="club-events-section">
    <header><ClubTitle>Evenimente în curând</ClubTitle><ArrowLink href={editorialHref("/evenimente",{universe})}>Vezi toate evenimentele</ArrowLink></header>
    <p className="club-caption">Concepte demonstrative · Calendarul și înscrierile sunt în pregătire.</p>
    {upcoming.length?<ul className="club-event-grid">{upcoming.map(item=>{
      const eventUniverse=item.universes[0];
      const name=universes.find(({slug})=>slug===eventUniverse)?.name??"Toate universurile";
      const [day,month]=eventCalendar.format(new Date(item.date+"T12:00:00Z")).split(" ");
      return <li key={item.slug}><Link href={previewEventHref(item.slug)}>
        <div className="club-event-photo"><Photo file={eventUniverse?eventPhotos[eventUniverse]:"community/ride-together.webp"} sizes="(max-width:640px) 45vw, 18vw" />
          <time dateTime={item.date} aria-label={eventCalendar.format(new Date(item.date+"T12:00:00Z"))}><strong>{day}</strong>{month.replace(".","")}</time>
        </div>
        <div className="club-event-copy"><h3>{item.title}</h3><p>{item.location}</p><span>{name}</span><span>Previzualizare</span></div>
      </Link></li>;
    })}</ul>:<p className="club-empty">Momentan nu avem evenimente viitoare pentru această selecție.</p>}
  </section>;
}

export function AdventureClubLanding({universe,source}:{universe?:UniverseId;source?:string}){
  const steps=[{Icon:UserRound,title:"Îți creezi cont EST BIKE"},{Icon:Mountain,title:"Participi la activități și ești activ în comunitate"},{Icon:Trophy,title:"Acumulezi puncte și deblochezi beneficii"}];
  return <main id="continut" className="club-page">
    <ClubViewEvent subject={source??"landing"} />
    <ClubHero source={source} />
    <div className="club-wrap">
      <ul className="club-values">
        {valuePropositions.map(({Icon,title,description})=><li key={title}><Icon aria-hidden="true" /><div><h2>{title}</h2><p>{description}</p></div></li>)}
      </ul>
      <section className="club-benefits" aria-labelledby="club-benefits-title">
        <div>
          <ClubTitle id="club-benefits-title">Ce primești ca membru</ClubTitle>
          <ul className="club-benefit-grid">{membershipBenefits.map(({Icon,title,photo},index)=><li key={title}>
            <ClubBenefitLink index={index}><Photo file={photo} sizes="(max-width:700px) 50vw, 25vw" /><h3><Icon aria-hidden="true" />{title}</h3></ClubBenefitLink>
          </li>)}</ul>
        </div>
        <ClubActivationPanel />
      </section>
      <div className="club-double club-explainer">
        <section id="cum-functioneaza">
          <ClubTitle>Cum funcționează</ClubTitle>
          <ol className="club-steps">{steps.map(({Icon,title},index)=><li key={title}><span>{index+1}</span><Icon aria-hidden="true" /><p>{title}</p>{index<steps.length-1&&<ArrowRight className="club-step-arrow" aria-hidden="true" />}</li>)}</ol>
        </section>
        <section id="recompense">
          <ClubTitle>Exemple de recompense</ClubTitle>
          <ul className="club-reward-examples">{rewardExamples.map((item,index)=><li key={item.title}><Link href={clubHref("rewards")}>
            <div className="club-reward-photo"><Photo file={item.photo} sizes="(max-width:640px) 36vw, 17vw" />{index===1&&<Ticket aria-hidden="true" />}</div>
            <h3>{item.title}</h3><p>{item.description}</p>
          </Link></li>)}</ul>
        </section>
      </div>
      <div className="club-double club-discovery">
        <ClubUpcomingEvents universe={universe} />
        <section><header><ClubTitle>Comunitatea noastră</ClubTitle><ArrowLink href={clubHref("comunitate")}>Vezi povești din comunitate</ArrowLink></header>
          <p className="club-caption">Fotografii ilustrative din universurile EST BIKE.</p><CommunityGallery universe={universe} />
        </section>
      </div>
    </div>
    <section className="club-closing" aria-label="Comunitatea Adventure Club">
      <Photo file="hero/manufacturers-directory-hero.webp" sizes="100vw" />
      <ul className="club-wrap">{closingPillars.map(({Icon,title,description})=><li key={title}><Icon aria-hidden="true" /><div><strong>{title}</strong><p>{description}</p></div></li>)}</ul>
    </section>
  </main>;
}
