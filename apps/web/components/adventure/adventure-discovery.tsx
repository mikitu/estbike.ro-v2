import { RouteBookmark } from "./route-feature-controls";
import Link from "next/link";
import {
  ArrowRight, ArrowUp, Bike, CalendarDays, ChartNoAxesColumnIncreasing, ChevronRight, Clock3, Download,
  Lightbulb, MapPinned, Mountain, Route, Signpost, UsersRound,
} from "lucide-react";
import type { PublicAdventureDiscovery, PublicAdventureDiscoveryItem } from "../../../../packages/api-client/adventure";
import { universeHref, type UniverseId } from "../../lib/adventure";
import { adventureRead, adventureUniverseNames, detailHref, mediaHref } from "../../lib/adventure-hub";
import { articlePath } from "../../lib/editorial/links";
import { Photo } from "../visuals";
import { CollectionMap } from "./collection";
import { DiscoveryFilters, DiscoveryReset, DiscoverySort } from "./discovery-controls";
import { discoveryHref, discoveryState, type DiscoverySearchParams, type DiscoveryState } from "./discovery-query";
import "./adventure-discovery.css";

type Composition = NonNullable<PublicAdventureDiscovery["composition"]>;
type Discipline = Composition["navigation"][number];
type DiscoveryGuide = PublicAdventureDiscovery["guides"][number];

const disciplineIcons = {
  mountain: Mountain, mtb: Mountain, road: Signpost, gravel: Route, route: Route, bike: Bike,
  "e-bike": Bike, users: UsersRound, experience: UsersRound, experiences: UsersRound,
};
const highlightIcons = [MapPinned, Mountain, UsersRound, Lightbulb];
const decimal = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("ro-RO");

function isActive(discipline: Discipline, state: DiscoveryState) {
  if (discipline.filter === "experience") return state.kind === "experience";
  if (discipline.filter === "electric") return state.electric === "true";
  return Boolean(discipline.value && state.discipline?.toLowerCase() === discipline.value.toLowerCase());
}

function disciplineHref(universe: UniverseId, discipline: Discipline, state: DiscoveryState) {
  const active = isActive(discipline, state);
  const next = { ...state, kind: undefined, discipline: undefined, electric: undefined, pagina: undefined } as DiscoveryState;
  if (!active) {
    if (discipline.filter === "experience") next.kind = "experience";
    if (discipline.filter === "electric") next.electric = "true";
    if (discipline.filter === "discipline") next.discipline = discipline.value ?? undefined;
  }
  return discoveryHref(universe, next);
}

function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function duration(value: number) {
  const hours = Math.floor(value / 60), minutes = Math.round(value % 60);
  if (hours && minutes) return `${hours} h ${minutes} min`;
  return hours ? `${hours} h` : `${minutes} min`;
}

function timeLabel(value: number) {
  return value === 1440 ? "1 zi" : value > 1440 && value % 1440 === 0 ? `${value / 1440} zile` : duration(value);
}

function routeDimension(actual: unknown, planning: unknown, format: (value: number) => string, concept: boolean) {
  if (concept && planning && typeof planning === "object" && "min" in planning && "max" in planning) {
    const low = numeric(planning.min), high = numeric(planning.max);
    if (low !== undefined && high !== undefined) return `≈ ${low === high ? format(high) : format(low) + " – " + format(high)}`;
  }
  const value = numeric(actual);
  return value === undefined ? undefined : (concept ? "≈ " : "") + format(value);
}

function DiscoveryMetrics({ item }: { item: PublicAdventureDiscoveryItem }) {
  const details = item.details;
  const concept = item.editorialConcept;
  const distance = routeDimension(details.distanceMeters, details.planningDistanceMeters, value => decimal.format(value / 1000) + " km", concept);
  const gain = routeDimension(details.elevationGainMeters, null, value => integer.format(value) + " m", concept);
  const time = routeDimension(details.durationMinutes, details.planningDurationMinutes, timeLabel, concept);
  if (!distance && !gain && !time) return null;
  return <ul className="ad-discovery-metrics" aria-label={concept ? "Estimări pentru planificare" : "Date despre tură"}>
    {distance && <li><Route aria-hidden="true" /><span className="sr-only">Distanță </span>{distance}</li>}
    {gain && <li><ArrowUp aria-hidden="true" /><span className="sr-only">Urcare cumulată </span>{gain}</li>}
    {time && <li>{item.kind === "experience" ? <CalendarDays aria-hidden="true" /> : <Clock3 aria-hidden="true" />}<span className="sr-only">Durată </span>{time}</li>}
  </ul>;
}

function difficultyTone(difficulty: string) {
  const code = difficulty.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (/greu|dificil|hard|expert/.test(code)) return "hard";
  if (/mediu|moderate|intermediar/.test(code)) return "medium";
  if (/usor|easy/.test(code)) return "easy";
}

function discoveryTag(item: PublicAdventureDiscoveryItem, navigation: Discipline[]) {
  if (item.kind === "experience") return { title: "Experiență", tone: "purple" };
  const discipline = navigation.find(entry => entry.filter === "discipline"
    && item.disciplines.some(value => value.toLowerCase() === entry.value?.toLowerCase()));
  const electric = item.details.electricSuitability === true && navigation.find(entry => entry.filter === "electric");
  if (discipline) return { title: discipline.title, tone: discipline.icon === "gravel" || discipline.slug === "gravel" ? "blue" : undefined };
  if (electric) return { title: electric.title, tone: "pink" };
  return item.disciplines[0] ? { title: item.disciplines[0] } : undefined;
}

function DiscoveryCard({ item, navigation }: { item: PublicAdventureDiscoveryItem; navigation: Discipline[] }) {
  const href = detailHref(item.kind, item.slug);
  const tag = discoveryTag(item, navigation);
  const difficulty = typeof item.details.difficulty === "string" ? item.details.difficulty : undefined;
  return <article className="ad-discovery-card">
    <div className="ad-discovery-card-media">
      {item.hero && <Photo src={mediaHref(item.hero)} alt={item.hero.alt ?? ""} sizes="(max-width: 480px) 92vw, (max-width: 695px) 46vw, 32vw" />}
      {tag && <span className="ad-discovery-chip" data-tone={tag.tone}>{tag.title}</span>}
    </div>
    <div className="ad-discovery-card-body">
      <h3><Link href={href}>{item.title}</Link></h3>
      <p className="ad-discovery-card-summary">{item.summary}</p>
      <DiscoveryMetrics item={item} />
      <div className="ad-discovery-card-foot">
        <div className="ad-discovery-card-labels">
          {difficulty && <span className="ad-discovery-difficulty" data-tone={difficultyTone(difficulty)} title="Efort fizic"><ChartNoAxesColumnIncreasing aria-hidden="true" />{difficulty}</span>}
          {item.editorialConcept && <span className="ad-discovery-concept">Idee de tură</span>}
        </div>
        <div className="route-bookmark-actions">
          {item.kind === "route" && !item.isDemo && <RouteBookmark id={item.id} className="ad-discovery-action" title={item.title}/>}
        <Link className="ad-discovery-action ad-discovery-primary ad-discovery-square" href={href} aria-label={`Vezi detaliile pentru ${item.title}`}>
          <ArrowRight aria-hidden="true" />
        </Link>
        </div>
      </div>
    </div>
  </article>;
}

function FeaturedExperience({ item }: { item: PublicAdventureDiscoveryItem }) {
  return <section className="ad-discovery-feature" aria-labelledby="ad-discovery-feature-title">
    <div className="ad-discovery-feature-media">
      {item.hero && <Photo src={mediaHref(item.hero)} alt={item.hero.alt ?? ""} sizes="(max-width: 480px) 92vw, 45vw" />}
    </div>
    <div className="ad-discovery-feature-copy">
      <p className="ad-discovery-kicker">Experiență recomandată</p>
      <h2 id="ad-discovery-feature-title">{item.title}</h2>
      <p>{item.summary}</p>
      <div className="ad-discovery-feature-foot">
        <DiscoveryMetrics item={item} />
        <Link className="ad-discovery-action ad-discovery-primary" href={detailHref("experience", item.slug)}>
          Vezi detaliile experienței <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  </section>;
}

function DiscoveryMap({ universe, state, item }: { universe: UniverseId; state: DiscoveryState; item: PublicAdventureDiscoveryItem | null }) {
  const geometry = item && !item.editorialConcept && !item.isDemo ? item.geometry : null;
  const position = item?.position ? [item.position.longitude, item.position.latitude] : undefined;
  const point = geometry?.coordinates[0]?.[0] ?? position;
  const mapQuery = new URLSearchParams({ univers: universe, tip: "route" });
  if (state.discipline) mapQuery.set("discipline", state.discipline);
  if (state.electric) mapQuery.set("electric", state.electric);
  const mapHref = "/adventure-map?" + mapQuery.toString();
  const rows = item && point ? [{
    id: item.id, number: 1, title: item.title, point,
    href: "/adventure-map?traseu=" + encodeURIComponent(item.slug), route: geometry ? { geometry } : null,
  }] : [];
  const distance = numeric(item?.details.distanceMeters);
  const gain = numeric(item?.details.elevationGainMeters);
  return <section className="ad-discovery-map" aria-labelledby="ad-discovery-map-title">
    <div className="ad-discovery-map-media">
      <CollectionMap rows={rows} variant="preview" relief="/assets/editorial/relief-ro.webp" tracks label="Repere geografice Adventure Map" />
      {rows.length > 0 && item && <div className="ad-discovery-map-label">
        <strong>{item.title}</strong>
        {geometry ? <>
          {distance !== undefined && <span>Distanță {decimal.format(distance / 1000)} km</span>}
          {gain !== undefined && <span>Urcare cumulată {integer.format(gain)} m</span>}
        </> : <span>{item.region ?? "Reper geografic"}</span>}
      </div>}
    </div>
    <div className="ad-discovery-map-copy">
      <h2 className="ad-discovery-heading" id="ad-discovery-map-title">Harta traseelor</h2>
      <p>Explorează reperele și destinațiile pe hartă. Pentru traseele documentate poți vedea geometria, profilul de altitudine și fișierele GPX disponibile.</p>
      <div className="ad-discovery-map-actions">
        <Link className="ad-discovery-action ad-discovery-primary" href={mapHref}>Deschide harta interactivă <ArrowRight aria-hidden="true" /></Link>
        {geometry && item?.gpxMediaId && <a className="ad-discovery-action" href={mediaHref({ id: item.gpxMediaId, reference: null })}>
          <Download aria-hidden="true" /> Descarcă traseul (GPX)
        </a>}
      </div>
    </div>
  </section>;
}

function DiscoveryGuides({ guides }: { guides: DiscoveryGuide[] }) {
  if (!guides.length) return null;
  return <section className="ad-discovery-guides" aria-labelledby="ad-discovery-guides-title">
    <h2 className="ad-discovery-heading" id="ad-discovery-guides-title">Ghiduri utile pentru tura ta</h2>
    <div className="ad-discovery-grid">
      {guides.slice(0, 3).map(guide => <article key={guide.id} className="ad-discovery-guide">
        <div className="ad-discovery-guide-media">
          {guide.hero && <Photo src={guide.hero.href} alt={guide.hero.alt ?? ""} sizes="(max-width: 480px) 42vw, (max-width: 695px) 21vw, 15vw" />}
        </div>
        <div className="ad-discovery-guide-copy">
          <h3><Link href={articlePath(guide.slug)}>{guide.title}</Link></h3>
          <div className="ad-discovery-guide-foot">
            <p><Clock3 aria-hidden="true" />{guide.minutes} min citire</p>
            <Link className="ad-discovery-action ad-discovery-primary ad-discovery-square" href={articlePath(guide.slug)} aria-label={`Citește ${guide.title}`}>
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>)}
    </div>
  </section>;
}

export async function AdventureDiscovery({ universe, universeLabel, title, raw }: {
  universe: UniverseId; universeLabel?: string; title: string; raw: DiscoverySearchParams;
}) {
  const { state, query, page } = discoveryState(raw);
  const result = await adventureRead(client => client.discovery({ universe, ...query }));
  const data = result.data;
  const composition = data?.composition;
  const navigation = composition?.navigation ?? [];
  const label = universeLabel ?? adventureUniverseNames[universe];
  const filtered = Object.entries(state).some(([key, value]) => value && key !== "pagina" && key !== "sort");
  const resultsTitle = state.kind === "experience" ? "Experiențe" : filtered ? "Rezultatele căutării" : "Trasee recomandate";
  const pages = data ? Math.ceil(data.total / data.limit) : 0;
  return <main className="ad-discovery" id="continut">
    <header className="ad-discovery-hero">
      {composition?.hero && <div className="ad-discovery-hero-media">
        <Photo src={mediaHref(composition.hero)} alt={composition.hero.alt ?? ""} sizes="(max-width: 695px) 100vw, 74vw" preload />
      </div>}
      <div className="ad-discovery-shell ad-discovery-hero-copy">
        <nav className="ad-discovery-breadcrumb" aria-label="Navigare contextuală">
          <Link href="/adventure-hub">Adventure Hub</Link><ChevronRight aria-hidden="true" />
          <Link href={universeHref(universe)}>{label}</Link><ChevronRight aria-hidden="true" />
          <strong aria-current="page">Trasee &amp; Experiențe</strong>
        </nav>
        <p className="ad-discovery-kicker">{label}</p>
        <h1>{composition?.title ?? title}</h1>
        {composition?.summary && <p className="ad-discovery-intro">{composition.summary}</p>}
        {Boolean(composition?.highlights.length) && <ul className="ad-discovery-highlights">
          {composition?.highlights.map((highlight, index) => {
            const Icon = highlightIcons[index % highlightIcons.length];
            return <li key={highlight}><Icon aria-hidden="true" />{highlight}</li>;
          })}
        </ul>}
      </div>
    </header>
    {navigation.length > 0 && <nav className="ad-discovery-shell ad-discovery-nav" aria-label="Discipline și experiențe">
      {navigation.map(discipline => {
        const Icon = disciplineIcons[discipline.icon.toLowerCase() as keyof typeof disciplineIcons] ?? Bike;
        return <Link key={discipline.slug} className="ad-discovery-nav-card" href={disciplineHref(universe, discipline, state)} scroll={false}
          aria-current={isActive(discipline, state) ? "true" : undefined}>
          {discipline.hero && <Photo src={mediaHref(discipline.hero)} alt={discipline.hero.alt ?? ""} sizes="(max-width: 695px) 32vw, 20vw" />}
          <Icon aria-hidden="true" /><strong>{discipline.title}</strong><span>{discipline.description}</span>
        </Link>;
      })}
    </nav>}
    {data && <DiscoveryFilters key={discoveryHref(universe, state)} universe={universe} state={state} facets={data.facets} />}
    <div className="ad-discovery-shell ad-discovery-content">
      <section aria-labelledby="ad-discovery-results-title">
        <div className="ad-discovery-results-head">
          <h2 className="ad-discovery-heading" id="ad-discovery-results-title">{resultsTitle}</h2>
          {data && <DiscoverySort universe={universe} state={state} facets={data.facets} />}
        </div>
        {data?.items.length ? <div className="ad-discovery-grid">
          {data.items.map(item => <DiscoveryCard key={item.id} item={item} navigation={navigation} />)}
        </div> : <div className="ad-discovery-empty">
          <p role="status">{data ? "Nu am găsit ture pentru această selecție." : "Traseele și experiențele sunt temporar indisponibile."}</p>
          {data && (filtered || page > 1) && <DiscoveryReset universe={universe} />}
        </div>}
      </section>
      {data?.featuredExperience && <FeaturedExperience item={data.featuredExperience} />}
      <DiscoveryMap universe={universe} state={state} item={data?.mapPreview ?? null} />
      {data && <DiscoveryGuides guides={data.guides} />}
      {pages > 1 && <nav aria-label="Pagini de trasee și experiențe" className="ad-discovery-pagination">
        {page > 1 && <Link className="ad-discovery-action" href={discoveryHref(universe, { ...state, pagina: String(page - 1) })}>Anterior</Link>}
        <span>Pagina {page} din {pages}</span>
        {page < pages && <Link className="ad-discovery-action" href={discoveryHref(universe, { ...state, pagina: String(page + 1) })}>Următor</Link>}
      </nav>}
    </div>
  </main>;
}
