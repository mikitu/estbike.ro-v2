import Link from "next/link";
import { ArrowRight, Bike, CalendarDays, CarFront, Compass, Gift, Grid2X2, MapPin, MessageSquare, Ship, Snowflake, UsersRound } from "lucide-react";
import { adventureSeasons, universes, type UniverseId } from "../../lib/adventure";
import { routeDetailSlug, type AdventureRoute } from "../../lib/adventure-routes";
import { demoEvents, previewEventHref } from "../../lib/editorial/discovery";
import { editorialHref, hubPath, journalPath, type EditorialQuery } from "../../lib/editorial/links";
import { editorialCategories } from "../../lib/editorial/types";
import { discover } from "../../lib/home";
import { ArrowLink, Photo } from "../visuals";

function MotorcycleIcon({ "aria-hidden": hidden }: { "aria-hidden"?: boolean | "true" }) {
  return <svg aria-hidden={hidden} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="5" cy="16" r="3.5" /><circle cx="19" cy="16" r="3.5" />
    <path d="m5 16 4-6h6m4 6-3.5-9H19M9 10 6 8H3m4 5 4 4h4l2-4" />
  </svg>;
}
const universeIcons = { moto: MotorcycleIcon, velo: Bike, "atv-ssv": CarFront, snow: Snowflake, marine: Ship };
const categoryIcons = { trasee: MapPin, review: Bike, ghid: Gift, povesti: MessageSquare, destinatii: Compass };
const timestamp = (date: string) => new Date(date + "T12:00:00Z");
const eventMonth = new Intl.DateTimeFormat("ro-RO", { month: "short", timeZone: "UTC" });
export const fullEventDate = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: "UTC" });

export function HubHero({ compact = false, title, image = "hero/adventure-hub-hero.webp", imageSrc, description }: {
  compact?: boolean;
  title?: string;
  image?: string;
  imageSrc?: string;
  description?: string;
}) {
  return <section className="hub-hero" data-compact={compact}>
    <Photo file={image} src={imageSrc} sizes="100vw" preload />
    <div className="hub-shell">
      <h1>{title ?? <>Adventure <em>Hub</em></>}</h1>
      <p>{description ?? "Explorează. Descoperă. Trăiește aventura."}</p>
    </div>
  </section>;
}

export function UniverseNavigation({ query, path = hubPath }: { query: EditorialQuery; path?: string }) {
  return <nav className="hub-universe-nav" aria-label="Universuri editoriale">
    <Link scroll={false} aria-current={query.universe ? undefined : "page"} href={editorialHref(path, { ...query, universe: undefined, page: 1 })}><Grid2X2 aria-hidden="true" />Toate articolele</Link>
    {universes.map(({ slug, shortName }) => {
      const Icon = universeIcons[slug];
      return <Link key={slug} scroll={false} aria-current={slug === query.universe ? "page" : undefined} href={editorialHref(path, { ...query, universe: slug, page: 1 })}>
        <Icon aria-hidden="true" />{shortName}
      </Link>;
    })}
  </nav>;
}

export function CategoryNavigation({ query, path = hubPath }: { query: EditorialQuery; path?: string }) {
  const categories = Object.values(editorialCategories).filter(({ id }) => path === journalPath || id !== "destinatii");
  return <nav className="hub-category-nav" aria-label="Categorii editoriale">
    <Link scroll={false} aria-current={query.category ? undefined : "page"} href={editorialHref(path, { ...query, category: undefined, page: 1 })}>Toate</Link>
    {categories.map(({ id, label }) => {
      const Icon = categoryIcons[id];
      return <Link key={id} scroll={false} aria-current={id === query.category ? "page" : undefined} href={editorialHref(path, { ...query, category: id, page: 1 })}>
        <Icon aria-hidden="true" />{label}
      </Link>;
    })}
  </nav>;
}

export function EditorialSearch({ query }: { query: EditorialQuery }) {
  return <form className="hub-search-form" action={journalPath} role="search">
    {query.universe && <input type="hidden" name="univers" value={query.universe} />}
    {query.category && <input type="hidden" name="categorie" value={query.category} />}
    <div><label htmlFor="hub-search">Caută articole</label><input id="hub-search" type="search" name="q" defaultValue={query.search} maxLength={120} /></div>
    <div><label htmlFor="hub-season">Anotimp</label><select id="hub-season" name="sezon" defaultValue={query.season ?? ""}>
      <option value="">Toate anotimpurile</option>
      {adventureSeasons.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
    </select></div>
    <div><label htmlFor="hub-sort">Sortează după</label><select id="hub-sort" name="sort" defaultValue={query.sort ?? "recomandate"}>
      <option value="recomandate">Recomandate</option>
      <option value="noi">Cele mai noi</option>
      <option value="citite">Cele mai citite</option>
    </select></div>
    <button className="button button-orange">Aplică <ArrowRight aria-hidden="true" /></button>
  </form>;
}

function RouteIllustration() {
  return <svg className="hub-map-trace" viewBox="0 0 240 120" aria-hidden="true">
    <path d="M38 103 C-1 89 101 71 66 59 S81 22 137 33 S195 10 208 30 S222 66 172 73 S162 100 123 90 S96 119 38 103Z"
      fill="none" stroke="var(--primary)" strokeWidth="2.7" strokeDasharray="1 3" strokeLinecap="round" />
    {[[61, 67], [119, 94], [171, 33]].map(([x,y]) => <g key={x} transform={"translate(" + x + " " + y + ")"}><path fill="var(--primary)" d="M0 0s8-9 8-15a8 8 0 0 0-16 0C-8-9 0 0 0 0Z" /><circle cy="-15" r="3" fill="#20251c" /></g>)}
  </svg>;
}

export function AdventureMapPreview({ universe, destinations }: { universe?: UniverseId; destinations: readonly AdventureRoute[] }) {
  return <section className="hub-map-panel" aria-labelledby="hub-map-title">
    <Photo file="editorial/adventure-map-preview.webp" sizes="(max-width: 850px) 92vw, 48vw" />
    <RouteIllustration />
    <div className="hub-panel-copy">
      <h2 id="hub-map-title"><MapPin aria-hidden="true" /> Adventure Map</h2>
      <p>Trasee, destinații și puncte de interes, pentru următoarea ta aventură.</p>
      {universe && <p className="hub-panel-destinations">{destinations.slice(0, 2).map(item => <Link key={item.slug} href={discover(routeDetailSlug(item.slug))}>{item.title}</Link>)}</p>}
      <ArrowLink className="button button-outline" href={editorialHref("/adventure-map", { universe })}>Explorează harta</ArrowLink>
      <small>Traseu ilustrativ</small>
    </div>
  </section>;
}

export function EventRows({ events }: { events: typeof demoEvents }) {
  return events.length ? <ul className="hub-event-list">
    {events.map(event => {
      const universe = universes.find(item => item.slug === event.universes[0]);
      const Icon = universe ? universeIcons[universe.slug] : Grid2X2;
      const date = timestamp(event.date);
      return <li key={event.slug}>
        <time dateTime={event.date} aria-label={fullEventDate.format(date)}>{date.getUTCDate()}<small>{eventMonth.format(date)}</small></time>
        <div><strong>{event.title}</strong><small><Icon aria-hidden="true" /> {universe?.shortName ?? "Toate universurile"}</small></div>
        <ArrowLink href={previewEventHref(event.slug)}>RSVP<span className="sr-only"> — previzualizare pentru {event.title}</span></ArrowLink>
      </li>;
    })}
  </ul> : <p>Nu sunt previzualizări pentru această selecție.</p>;
}

export function RideTogetherPreview({ universe }: { universe?: UniverseId }) {
  const events = universe ? demoEvents.filter(event => event.universes.includes(universe) || event.universes.length === 0) : demoEvents;
  return <section className="hub-ride-panel" aria-labelledby="hub-ride-title">
    <div className="hub-panel-copy">
      <h2 id="hub-ride-title"><CalendarDays aria-hidden="true" /> Ride Together</h2>
      <p>Evenimente, ture și experiențe alături de comunitate.</p>
      <ArrowLink className="button button-outline" href={editorialHref("/evenimente", { universe })}>Vezi calendarul</ArrowLink>
    </div>
    <div className="hub-ride-events"><EventRows events={events.slice(0, 3)} /><small>Evenimente fictive</small></div>
  </section>;
}

export function AdventureClubBanner({ universe }: { universe?: UniverseId }) {
  return <section className="hub-club-banner" aria-labelledby="hub-club-title">
    <Photo file="community/adventure-club-banner.webp" sizes="100vw" />
    <div className="hub-shell">
      <h2 id="hub-club-title">Fă parte din<br />comunitatea<br />aventurierilor!</h2>
      <p>Înscrie-te în Adventure Club și hai să descoperim împreună trasee noi, echipamente de top și experiențe memorabile, în toate cele {universes.length} universuri EST BIKE ADVENTURE.</p>
      <ArrowLink className="button button-outline" href={editorialHref("/adventure-club", { universe })}><UsersRound aria-hidden="true" /> Înscrie-te în Adventure Club</ArrowLink>
    </div>
  </section>;
}
