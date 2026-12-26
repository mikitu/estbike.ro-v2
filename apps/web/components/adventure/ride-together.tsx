import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, Bike, CalendarDays, ChevronDown, CirclePlay, Clock3, Compass,
  Map, MapPin, Mountain, Snowflake, Users, Waves,
} from "lucide-react";
import type { ReactNode } from "react";
import { editorialHref } from "../../lib/editorial/links";
import { asset } from "../../lib/home";
import { mediaHref } from "../../lib/adventure-hub";
import {
  badgeMonth, calendarPath, dateRange, eventHref, queryHref, ridePath, rideUniverses, sessionDays,
  type RideEvent, type RideState, type eventOptions, eventTime,
} from "../../lib/ride-together";
import type { UniverseId } from "../../lib/adventure";
import { RideRetry } from "./ride-controls";

const universeIcons = { moto: Bike, velo: Bike, "atv-ssv": Mountain, snow: Snowflake, marine: Waves };
const universeScenes = {
  moto: "editorial/hub-featured-transalpina.webp", velo: "editorial/velo-trasee-romania.webp",
  "atv-ssv": "community/atv-ssv-experience.webp", snow: "community/snow-experience.webp", marine: "community/marine-experience-banner.webp",
};

export const landingPhoto = asset("hero/aventura-comunitate.webp");
export const calendarPhoto = asset("community/ride-together.webp");
export const eventPhoto = (event: RideEvent) => event.hero ? mediaHref(event.hero) :
  asset(event.universes[0] ? universeScenes[event.universes[0]] : "community/ride-together.webp");
export const statusLabels = {
  open: "Înscrieri deschise", upcoming: "Înscrieri în curând", full: "Complet", closed: "Înscrieri închise",
  cancelled: "Eveniment anulat", completed: "Eveniment încheiat", postponed: "Amânat",
  interest: "Listă de interes", information: "Eveniment informativ",
};

export function RideImage({ src, sizes, priority = false, alt = "" }: { src: string; sizes: string; priority?: boolean; alt?: string }) {
  return <Image className="rt-image" src={src} alt={alt} sizes={sizes} fill preload={priority}
    unoptimized={!src.startsWith("/assets/")}/>;
}

export function RideHero({ kind, title, eyebrow, summary, image, children, benefits }: {
  kind: "landing" | "calendar" | "detail"; title: ReactNode; eyebrow: ReactNode;
  summary: ReactNode; image: string; children?: ReactNode; benefits?: ReactNode;
}) {
  const back = kind === "landing" ? "/adventure-hub" : ridePath;
  return <header className={"rt-hero rt-hero-" + kind}>
    <RideImage src={image} sizes="100vw" priority/>
    <div className="shell rt-hero-inner">
      <Link href={back} className="rt-back"><ArrowLeft aria-hidden="true"/>{kind === "landing" ? "Adventure Hub" : "Ride Together"}</Link>
      <div className="rt-hero-row">
        <div className="rt-hero-copy">
          <div className="rt-kicker">{eyebrow}</div>
          <h1 className="site-page-title">{title}</h1>
          <div className="rt-hero-summary">{summary}</div>
          {children}
        </div>
        {benefits}
      </div>
    </div>
  </header>;
}

export function RideHeading({ title, href, label }: { title: string; href?: string; label?: string }) {
  return <div className="rt-heading"><h2 className="site-section-title">{title}</h2>
    {href && <Link href={href}>{label ?? "Vezi calendarul complet"}<ArrowRight aria-hidden="true"/></Link>}
  </div>;
}

export function UniverseLabel({ universe }: { universe?: UniverseId }) {
  if (!universe) return <><Compass aria-hidden="true"/>Toate universurile</>;
  const Icon = universeIcons[universe];
  return <><Icon aria-hidden="true"/>{rideUniverses[universe]}</>;
}

export function EventStatus({ event }: { event: RideEvent }) {
  return <span className="rt-status" data-state={event.participation}>{statusLabels[event.participation]}</span>;
}

export function EventCapacity({ event, meter = false }: { event: RideEvent; meter?: boolean }) {
  const session = event.session;
  if (!session || event.participation === "interest" || event.participation === "information") return null;
  return <div className="rt-capacity">
    <span><Users aria-hidden="true"/>{session.confirmed} / {session.capacity} locuri</span>
    {meter && <progress value={session.confirmed} max={session.capacity} aria-label="Locuri confirmate"/>}
  </div>;
}

export function RideEventCard({ event }: { event: RideEvent }) {
  const key = event.session ? sessionDays(event.session)[0] : undefined;
  return <Link className="site-panel rt-event" href={eventHref(event)}>
    <div className="rt-event-picture">
      <RideImage src={eventPhoto(event)} sizes="(max-width: 560px) 92vw, (max-width: 1050px) 46vw, 23vw"/>
      {key && <time className="rt-date-badge" dateTime={event.session!.startsAt}>
        <strong>{Number(key.slice(-2))}</strong><span>{badgeMonth(key)}</span>
      </time>}
      <div className="rt-card-tags"><span>{event.universes.length === 1 ? rideUniverses[event.universes[0]] : "Mai multe universuri"}</span>
        {event.isDemo && <small>Demo</small>}</div>
    </div>
    <div className="rt-event-copy">
      <h3>{event.title}</h3>
      {event.location && <span className="rt-meta"><MapPin aria-hidden="true"/>{event.location}</span>}
      <div className="rt-card-tail"><EventCapacity event={event}/><EventStatus event={event}/><ArrowRight className="rt-card-arrow" aria-hidden="true"/></div>
    </div>
  </Link>;
}

export function RideCards({ events }: { events: RideEvent[] }) {
  return <div className="rt-cards">{events.map(event => <RideEventCard key={event.id} event={event}/>)}</div>;
}

export function FeaturedAdventure({ event }: { event: RideEvent }) {
  return <section className="site-panel rt-feature">
    <div className="rt-feature-picture"><RideImage src={eventPhoto(event)} sizes="(max-width: 750px) 94vw, 46vw"
      alt={event.hero?.alt ?? ""}/></div>
    <div className="rt-feature-copy">
      <div className="rt-feature-badges"><span className="rt-ribbon">Următoarea aventură</span>{event.isDemo && <span className="rt-demo">Previzualizare fictivă</span>}</div>
      <h2>{event.title}</h2>
      <div className="rt-meta-row"><span><UniverseLabel universe={event.universes.length === 1 ? event.universes[0] : undefined}/></span>
        {event.eventType && <span>{event.eventType}</span>}
        {event.location && <span><MapPin aria-hidden="true"/>{event.location}</span>}
        {event.session && <span><CalendarDays aria-hidden="true"/>{dateRange(event.session)}</span>}
      </div>
      <p>{event.summary}</p>
      <div className="rt-feature-tail"><div><EventCapacity event={event} meter/><EventStatus event={event}/></div>
        <Link className="site-action site-action-primary" href={eventHref(event)}>{event.participation === "open" ? "Vezi înscrierile" : "Vezi evenimentul"}<ArrowRight aria-hidden="true"/></Link>
      </div>
    </div>
  </section>;
}

export function RideEmpty({ children, href, label, retry = false }: { children: ReactNode; href?: string; label?: string; retry?: boolean }) {
  return <div className="site-panel rt-empty" role="status"><Compass aria-hidden="true"/><p>{children}</p>
    {retry && <RideRetry/>}{href && label && <Link className="site-action" href={href}>{label}<ArrowRight aria-hidden="true"/></Link>}
  </div>;
}

export function RideFilters({ path, state, options, landing = false, children }: {
  path: string; state: RideState; options: ReturnType<typeof eventOptions>; landing?: boolean; children?: ReactNode;
}) {
  const { universe, region, type, range, month, view } = state;
  const defaults = { region, type, range, month, view };
  return <div className={"rt-filters" + (landing ? " rt-filters-landing" : "")}>
    {landing && <nav className="site-panel rt-universes" aria-label="Filtre pe univers">
      <Link aria-current={!universe ? "true" : undefined} href={queryHref(path, defaults)}>Toate evenimentele</Link>
      {(Object.keys(rideUniverses) as UniverseId[]).map(key => <Link key={key} aria-current={key === universe ? "true" : undefined}
        href={queryHref(path, { ...defaults, universe: key })}><UniverseLabel universe={key}/></Link>)}
    </nav>}
    <form action={path} className="rt-filter-form">
      {month && <input type="hidden" name="month" value={month}/>}
      {view && <input type="hidden" name="view" value={view}/>}
      {landing && universe && <input type="hidden" name="universe" value={universe}/>}
      {!landing && <Filter name="universe" label="Univers" value={universe} icon={<Mountain/>} empty="Toate universurile" options={Object.entries(rideUniverses)}/>}
      <Filter name="region" label="Regiune" value={region} icon={<MapPin/>} empty="Toate regiunile" options={options.regions.map(value => [value, value])}/>
      {landing ? <Filter name="range" label="Perioadă" value={range} icon={<CalendarDays/>} empty="Toate datele" options={[
        ["30", "Următoarele 30 de zile"], ["90", "Următoarele 90 de zile"], ["180", "Următoarele 180 de zile"],
      ]}/> : <Filter name="type" label="Tip eveniment" value={type} icon={<CalendarDays/>}
        empty="Toate tipurile" options={options.types.map(value => [value, value])}/>}
      <button className="site-action" type="submit">Aplică</button>
    </form>
    {children}
  </div>;
}

function Filter({ name, label, icon, empty, value, options }: {
  name: string; label: string; icon: ReactNode; empty: string; value?: string; options: [string, string][];
}) {
  return <label className="site-panel rt-filter-control">
    <span className="rt-filter-icon" aria-hidden="true">{icon}</span><span>
      <small>{label}</small>
      <select name={name} defaultValue={value ?? ""}>
        <option value="">{empty}</option>
        {value && !options.some(([key]) => key === value) && <option value={value}>{value}</option>}
        {options.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
      </select>
    </span><ChevronDown className="rt-filter-chevron" aria-hidden="true"/>
  </label>;
}

export function CommunityActions({ interest }: { interest: boolean }) {
  return <div className="rt-actions">
    <Link className="site-action site-action-primary" href={interest ? "/adventure-hub#solicitare" : "/adventure-club#cum-functioneaza"}><Users aria-hidden="true"/>Alătură-te comunității<ArrowRight aria-hidden="true"/></Link>
    <Link className="site-action" href="#cum-functioneaza"><CirclePlay aria-hidden="true"/>Cum funcționează<ArrowRight aria-hidden="true"/></Link>
  </div>;
}

export function EcosystemLinks({ universe }: { universe?: UniverseId }) {
  return <div className="rt-ecosystem">
    <EcosystemLink href={editorialHref("/adventure-map", { universe })} image="editorial/adventure-map-preview.webp" title="Adventure Map" icon={<Map/>}>
      Descoperă traseele și destinațiile pe hartă.
    </EcosystemLink>
    <EcosystemLink href="/adventure-club" image="community/adventure-club-banner.webp" title="Adventure Club" icon={<Users/>}>
      Descoperă comunitatea EST BIKE Adventure.
    </EcosystemLink>
  </div>;
}

function EcosystemLink({ href, image, title, icon, children }: {
  href: string; image: string; title: string; icon: ReactNode; children: ReactNode;
}) {
  return <Link className="site-panel rt-ecosystem-link" href={href}>
    <RideImage src={asset(image)} sizes="(max-width: 720px) 92vw, 46vw"/>
    <span aria-hidden="true" className="rt-ecosystem-icon">{icon}</span>
    <div><h3>{title}</h3><p>{children}</p></div><ArrowRight className="rt-ecosystem-arrow" aria-hidden="true"/>
  </Link>;
}

export function CommunityValues({ compact = false }: { compact?: boolean }) {
  return <ul className={compact ? "rt-values rt-values-compact" : "rt-values"} id={compact ? undefined : "cum-functioneaza"}>
    <li><CalendarDays aria-hidden="true"/>Ture și întâlniri în toate universurile</li>
    <li><Users aria-hidden="true"/>Aventuri trăite împreună</li>
    <li><Mountain aria-hidden="true"/>Destinații noi de explorat</li>
    <li><Compass aria-hidden="true"/>Participare alături de comunitate</li>
  </ul>;
}

export function EventMeta({ event }: { event: RideEvent }) {
  return <div className="rt-event-meta"><div className="shell rt-meta-row">
    {event.session && <><span><CalendarDays aria-hidden="true"/>{dateRange(event.session)}</span>
      <span><Clock3 aria-hidden="true"/>{eventTime(event.session)}</span></>}
    {event.location && <span><MapPin aria-hidden="true"/>{event.location}</span>}
    <span><UniverseLabel universe={event.universes.length === 1 ? event.universes[0] : undefined}/></span>
  </div></div>;
}

export function RideUnavailable() {
  return <main className="rt" id="continut"><div className="shell rt-content">
    <RideEmpty retry>Evenimentele sunt temporar indisponibile.</RideEmpty>
  </div></main>;
}

export const fullCalendarHref = (state: RideState = {}) => queryHref(calendarPath, state);
