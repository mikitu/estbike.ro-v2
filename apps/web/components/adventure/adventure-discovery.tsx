import { AdventureRouteCard, DiscoveryMetrics, numeric } from "./adventure-route-card";
import Link from "next/link";
import {
  ArrowRight, Bike, ChevronRight, Clock3, Download,
  Lightbulb, MapPinned, Mountain, Route, Signpost, UsersRound,
} from "lucide-react";
import type { PublicAdventureDiscovery, PublicAdventureDiscoveryItem } from "../../../../packages/api-client/adventure";
import { universeHref, type UniverseId } from "../../lib/adventure";
import { adventureRead, adventureUniverseNames, detailHref, mediaHref } from "../../lib/adventure-hub";
import { articlePath } from "../../lib/editorial/links";
import { Photo } from "../visuals";
import { WebPagination } from "../pagination";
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
      <CollectionMap rows={rows} variant="preview" relief="/assets/adventure/maps/romania-relief.webp" tracks label="Repere geografice Adventure Map" />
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
          {data.items.map(item => <AdventureRouteCard key={item.id} item={item} navigation={navigation} />)}
        </div> : <div className="ad-discovery-empty">
          <p role="status">{data ? "Nu am găsit ture pentru această selecție." : "Traseele și experiențele sunt temporar indisponibile."}</p>
          {data && (filtered || page > 1) && <DiscoveryReset universe={universe} />}
        </div>}
      </section>
      {data?.featuredExperience && <FeaturedExperience item={data.featuredExperience} />}
      <DiscoveryMap universe={universe} state={state} item={data?.mapPreview ?? null} />
      {data && <DiscoveryGuides guides={data.guides} />}
      {data && <WebPagination label="Pagini de trasee și experiențe" page={page} pageSize={data.limit} total={data.total}
        href={value => discoveryHref(universe, { ...state, pagina:String(value) })}/>}
    </div>
  </main>;
}
