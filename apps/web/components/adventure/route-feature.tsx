import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUp, Backpack, Bike, CalendarDays, ChevronRight, Clock3, Gauge, MapPin, Mountain, Repeat2, Route, Settings, Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import type { PublicAdventureRecord } from "../../../../packages/api-client/adventure";
import { universes, universeHref } from "../../lib/adventure";
import { adventureRead, browseHref, detailHref, mediaHref, publicRoutePoints, type RoutePoint } from "../../lib/adventure-hub";
import { activities, kitHref } from "../../lib/kit/config";
import { findPublishedDailyTips, neaGicaPortrait } from "../../lib/nea-gica";
import { PhotoGallery } from "../editorial/controls";
import { CollectionMap, type MapMarker } from "./collection";
import { ElevationProfile, estimate, kilometers, list, minutes, routeSourceLinks } from "./route-detail";
import { RouteFeatureActions, RouteMapZoom } from "./route-feature-controls";
import { RouteMapAttribution } from "./route-region-map";
import "./route-feature.css";

const seasonNames: Record<string, string> = { primavara: "Primăvară", vara: "Vară", toamna: "Toamnă", iarna: "Iarnă" };
const routeTypes: Record<string, string> = { loop: "Circuit", point_to_point: "Punct la punct", out_and_back: "Dus–întors" };
const routeLevels: Record<string, string> = { easy: "Ușor", moderate: "Mediu", medium: "Mediu", hard: "Dificil", difficult: "Dificil" };
const metres = new Intl.NumberFormat("ro-RO");
const normalized = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase("ro");
const displaySeason = (value: string) => seasonNames[value] ?? value;
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const positionTuple = (point: NonNullable<RoutePoint["position"]>) => [point.longitude, point.latitude];
type Stage = { title: string; description: string };

function distance(item: PublicAdventureRecord) {
  const { details } = item;
  return finite(details.distanceMeters) ? kilometers(details.distanceMeters) : estimate(details.planningDistanceMeters, kilometers);
}

function duration(item: PublicAdventureRecord) {
  const { details } = item;
  return finite(details.durationMinutes) ? minutes(details.durationMinutes) : estimate(details.planningDurationMinutes, minutes);
}

function Panel({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return <section className={["rf-panel", className].filter(Boolean).join(" ")}>
    <h2 className="rf-heading">{title}</h2>{children}
  </section>;
}

function isStage(stage: unknown): stage is Stage {
  return !!stage && typeof stage === "object" && "title" in stage && "description" in stage &&
    typeof stage.title === "string" && typeof stage.description === "string";
}

function stageDistances(points: RoutePoint[], geometry: PublicAdventureRecord["geometry"], profile: PublicAdventureRecord["elevationProfile"]) {
  const distances = new Map<string, number>();
  if (!geometry || !profile) return distances;
  for (const { name, position } of points) {
    if (!position) continue;
    const metersPerDegreeLongitude = 111_320 * Math.cos(position.latitude * Math.PI / 180);
    const candidates: number[] = [];
    geometry.coordinates.forEach((segment, segmentIndex) => segment.forEach(([longitude, latitude], index) => {
      const offset = Math.hypot((longitude - position.longitude) * metersPerDegreeLongitude, (latitude - position.latitude) * 111_320);
      const distance = profile[segmentIndex]?.[index]?.[0];
      if (offset <= 35 && finite(distance)) candidates.push(distance);
    }));
    if (candidates.length && Math.max(...candidates) - Math.min(...candidates) <= 90) {
      distances.set(normalized(name), (Math.min(...candidates) + Math.max(...candidates)) / 2);
    }
  }
  return distances;
}

function stageInterval(title: string, distances: Map<string, number>) {
  const names = title.split(/[–—]|\s-\s/).map(normalized);
  if (names.length < 2) return;
  const start = distances.get(names[0]);
  const end = distances.get(names.at(-1) ?? "");
  if (start == null || end == null || end <= start) return;
  return `${kilometers(start)} – ${kilometers(end)}`;
}

export async function RouteFeature({ item, fallbackImage, children }: {
  item: PublicAdventureRecord;
  fallbackImage: string;
  children?: ReactNode;
}) {
  const details = item.details;
  const text = (value: unknown) => typeof value === "string" ? value : undefined;
  const level = (value: unknown) => typeof value === "string" ? routeLevels[value] ?? value : undefined;
  const elevation = (value: unknown) => finite(value) ? `${metres.format(value)} m` : undefined;
  const geometry = item.editorialConcept || item.isDemo ? null : item.geometry;
  const profile = geometry ? item.elevationProfile : null;
  const sources = routeSourceLinks(item.blocks);
  const officialGpx = sources.find(source => /^gpx oficial\b/i.test(source.label) && /\.gpx$/i.test(new URL(source.href).pathname));
  const elevationEstimate = sources.some(source => /altimetrie estimată/i.test(source.label)) ? "Estimare" : undefined;
  const destinations = item.linkedDestinations ?? [];
  const destination = destinations.find(entry => entry.position) ?? destinations[0];
  const universe = universes.find(entry => entry.slug === item.universes[0]);
  const discipline = item.disciplines?.find(entry => entry.universe === universe?.slug)?.discipline;
  const kitActivity = universe && discipline
    ? activities[universe.slug].find(([slug, label]) => normalized(slug) === normalized(discipline) || normalized(label) === normalized(discipline))?.[0]
    : undefined;
  const routeType = typeof details.type === "string" ? routeTypes[details.type] : undefined;
  const surface = [...new Set(list(details.surfaces))];
  const region = destination?.region ?? destination?.title;
  const season = list(details.seasons).map(displaySeason).join(" · ");
  const path = detailHref("route", item.slug);
  const mapHref = `/adventure-map?traseu=${encodeURIComponent(item.slug)}`;
  const routeListHref = universe?.slug === "velo" ? "/descopera/trasee-velo" : browseHref({ kind: "route", universe: universe?.slug });
  const hero = item.hero ? mediaHref(item.hero) : fallbackImage;
  const galleryEntries = item.media.filter((media, index, all) =>
    media.role === "gallery" && mediaHref(media) !== hero && all.findIndex(candidate => mediaHref(candidate) === mediaHref(media)) === index);
  const gallery = galleryEntries.map(media => ({
    src: mediaHref(media), alt: media.alt ?? media.caption ?? item.title, illustrative: media.illustrative,
    caption: [media.caption, media.credit, media.illustrative && "Imagine ilustrativă"].filter(Boolean).join(" · "),
  }));
  const intro = item.blocks.find(block => block.type === "introduction");
  const expectations = item.blocks.find(block => block.type === "expectations");
  const highlights = item.blocks.filter(block => block.type === "highlights");
  const accessNotes = item.blocks.filter(block => block.type === "practical" || block.type === "safety");
  const preparation = item.blocks.filter(block => block.type === "equipment");
  const faq = item.blocks.filter(block => block.type === "faq");
  const stages = Array.isArray(details.stages) ? details.stages.filter(isStage) : [];
  const primary = geometry?.coordinates[0]?.[0] ?? (destination?.position ? positionTuple(destination.position) : undefined);
  const markers: MapMarker[] = primary ? [{ id: item.id, number: 1, title: destination?.title ?? item.title, href: mapHref,
    point: primary, route: geometry ? { geometry } : undefined }] : [];
  const points = publicRoutePoints(details).map((point, index) => {
    const source = sources.find(source => normalized(source.label) === normalized(point.name));
    const linked = destinations.find(entry => normalized(entry.title) === normalized(point.name));
    const photo = galleryEntries.find(media => !media.illustrative && media.caption &&
      normalized(media.caption.split(/\s+[·—–-]\s+/)[0]) === normalized(point.name));
    const markerHref = point.position ? `${mapHref}&reper=${index + 1}` : undefined;
    if (point.position) markers.push({ id: `${item.id}-poi-${index}`, number: markers.length + 1, title: point.name,
      point: positionTuple(point.position), href: markerHref ?? mapHref });
    return { ...point, photo, source, href: markerHref ?? (linked ? detailHref("destination", linked.slug) : source?.href) };
  });
  for (const target of destinations) {
    if (target === destination || !target.position || markers.some(marker => normalized(marker.title) === normalized(target.title))) continue;
    markers.push({ id: target.id, number: markers.length + 1, title: target.title, point: positionTuple(target.position),
      href: detailHref("destination", target.slug) });
  }
  const sourceLinks = sources.filter(source => source !== officialGpx && !points.some(point => point.source === source));
  const distances = stageDistances([...points, ...destinations.map(entry => ({ name: entry.title, position: entry.position ?? undefined }))], geometry, profile);
  const facts = [
    { label: "Zonă", value: region, Icon: MapPin },
    { label: finite(details.distanceMeters) ? "Distanță" : "Distanță orientativă", value: distance(item), Icon: Route },
    { label: "Urcare cumulată", value: elevation(details.elevationGainMeters), Icon: ArrowUp, secondary: elevationEstimate },
    { label: "Altitudine maximă", value: elevation(details.maximumElevationMeters), Icon: Mountain, secondary: elevationEstimate },
    { label: "Durată estimată", value: duration(item), Icon: Clock3 },
    { label: "Dificultate", value: level(details.difficulty), Icon: Gauge, accent: true },
    { label: "Tip traseu", value: routeType ? [discipline, routeType].filter(Boolean).join(" · ") : discipline, Icon: Repeat2 },
  ].filter(fact => fact.value);
  const technical = [
    { label: "Dificultate", value: level(details.difficulty), Icon: Zap },
    { label: "Nivel tehnic", value: level(details.technicalDifficulty), Icon: Settings },
    { label: "Sezon sugerat", value: season, Icon: CalendarDays },
    { label: universe?.slug === "velo" ? "Potrivire bicicletă" : "Disciplină", value: discipline, Icon: universe?.slug === "velo" ? Bike : Route },
    { label: "Tip traseu", value: routeType, Icon: Repeat2 },
    { label: "Asistență electrică", value: typeof details.electricSuitability === "boolean" ? details.electricSuitability ? "Potrivit" : "Nepotrivit" : undefined, Icon: Zap },
  ].filter(fact => fact.value);
  const related = item.related.filter(row => row.kind === "route").slice(0, 3);
  const guides = (item.guides ?? []).slice(0, 3);
  const other = item.related.filter(row => row.kind === "destination" || row.kind === "experience");
  const [tips, routes] = await Promise.all([
    findPublishedDailyTips(new Set(item.dailyTipIds ?? [])),
    Promise.all(related.map(link => adventureRead(client => client.detail("route", link.slug)))),
  ]);
  const tip = tips.values().next().value;
  const planningNote = !tip ? highlights[0] : undefined;
  const overviewHighlights = planningNote ? highlights.slice(1) : highlights;
  const kit = kitHref({ univers: universe?.slug, activitate: kitActivity, sursa: "adventure_hub" });
  const hasMedia = item.media.some(media => media.role === "video" && media.reference);

  return <main className="route-feature" id="continut">
    <header className="rf-hero">
      <div className="rf-hero-image" style={{ backgroundImage: `url(${JSON.stringify(hero)})` }}/>
      <div className="rf-shell rf-hero-copy">
        <nav className="rf-breadcrumb" aria-label="Navigare">
          <Link href="/adventure-hub">Adventure Hub</Link><ChevronRight aria-hidden="true"/>
          {universe && <><Link href={universeHref(universe.slug)}>{universe.slug === "velo" ? "Universul Biciclete" : universe.name}</Link><ChevronRight aria-hidden="true"/></>}
          <Link href={routeListHref}>{universe?.slug === "velo" ? "Trasee & experiențe" : "Trasee"}</Link><ChevronRight aria-hidden="true"/>
          <span aria-current="page">{item.title}</span>
        </nav>
        {discipline && <span className="rf-discipline" data-discipline={discipline.toLowerCase()}>{discipline}</span>}
        <h1>{item.title}</h1>
        <p>{item.summary}</p>
        <RouteFeatureActions id={item.id} title={item.title} href={path} mapHref={markers.length ? "#harta-traseului" : undefined}
          gpxHref={geometry && item.gpxMediaId ? `/adventure-media/${item.gpxMediaId}` : undefined}
          officialGpxHref={officialGpx?.href}/>
      </div>
    </header>

    <div className="rf-shell rf-body">
      {facts.length > 0 && <dl className="rf-facts" aria-label="Datele traseului">
        {facts.map(({ label, value, Icon, accent, secondary }) => <div key={label}>
          <Icon aria-hidden="true" data-accent={accent}/><dt>{label}</dt><dd data-accent={accent}>{value}
            {secondary && <small className="rf-fact-secondary">{secondary}</small>}</dd>
        </div>)}
      </dl>}

      {(intro || expectations || overviewHighlights.length > 0 || !item.hero || item.hero.illustrative || markers.length > 0 || surface.length > 0 || accessNotes.length > 0 || profile || sourceLinks.length > 0) &&
        <div className="rf-row rf-overview">
          {(intro || expectations || overviewHighlights.length > 0 || !item.hero || item.hero.illustrative) && <section className="rf-about">
            <h2 className="rf-heading">Despre traseu</h2>
            {intro && <p>{intro.text}</p>}
            {expectations && <p>{expectations.text}</p>}
            {overviewHighlights.map((block, index) => <p key={index}>{block.heading && <strong>{block.heading} · </strong>}{block.text}</p>)}
            {(!item.hero || item.hero.illustrative) && <small>Imagine ilustrativă</small>}
          </section>}
          {markers.length > 0 && <section className="rf-map" id="harta-traseului" aria-label={geometry ? "Harta traseului" : "Harta destinației și a reperelor"}>
            <RouteMapZoom>
              <div className="rf-map-image"><CollectionMap rows={markers} tracks={Boolean(geometry)} variant="route" label={geometry ? "Harta traseului" : "Harta destinației și a reperelor"} relief="/assets/editorial/relief-ro.webp"/></div>
            </RouteMapZoom>
            <Link href={mapHref} className="rf-map-label"><MapPin aria-hidden="true"/>
              <span>{destination?.title ?? item.title}<small>{geometry ? "Adventure Map" : "Repere geografice"}</small></span><ArrowRight aria-hidden="true"/>
            </Link>
            <RouteMapAttribution markers={markers} tracks={Boolean(geometry)}/>
          </section>}
          {(surface.length > 0 || accessNotes.length > 0 || profile || sourceLinks.length > 0) && <Panel
            title={profile ? "Profil de altitudine" : surface.length ? "Suprafață și acces" : "Planificarea traseului"} className="rf-surface">
            {profile && <ElevationProfile lines={profile}/>}
            {surface.length > 0 && (profile ? <p className="rf-profile-surface"><strong>Suprafață</strong> {surface.join(" · ")}</p> :
              <ul>{surface.map(entry => <li key={entry}>{entry}</li>)}</ul>)}
            {accessNotes.length > 0 && <details className="rf-access-notes"><summary>Acces și pregătire</summary>
              {accessNotes.map((block, index) => <p key={index}>{block.text}</p>)}
            </details>}
            {sourceLinks.length > 0 && <p className="rf-source-links">{sourceLinks.map(source => <a key={source.href}
              href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a>)}</p>}
          </Panel>}
        </div>}

      {(technical.length > 0 || stages.length > 0 || points.length > 0) && <div className="rf-row rf-detail-grid">
        {technical.length > 0 && <Panel title="Detalii tehnice" className="rf-technical">
          <dl>{technical.map(({ label, value, Icon }) => <div key={label}><Icon aria-hidden="true"/><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {text(details.assessmentSource) && <small>{text(details.assessmentSource)}</small>}
        </Panel>}
        {stages.length > 0 && <Panel title={item.editorialConcept && !officialGpx ? "Etape propuse" : "Etape principale"}>
          <ol className="rf-timeline">{stages.map((stage, index) => {
            const interval = stageInterval(stage.title, distances);
            return <li key={index} className="rf-timeline-item">
              {interval && <span className="rf-stage-distance">{interval}</span>}
              <div><h3>{stage.title}</h3><p>{stage.description}</p></div>
            </li>;
          })}</ol>
        </Panel>}
        {points.length > 0 && <Panel title="Puncte de interes">
          <ul className="rf-points">{points.map((point, index) => {
            const content = <>
              {point.photo && <Image className="rf-point-photo" unoptimized width={120} height={80} src={mediaHref(point.photo)} alt=""/>}
              <div className="rf-point-copy"><h3><MapPin aria-hidden="true"/>{point.name}</h3>{point.description && <p>{point.description}</p>}</div>
              {point.href && <ArrowRight className="rf-point-arrow" aria-hidden="true"/>}
            </>;
            return <li key={index}>{point.href
              ? point.href.startsWith("https:")
                ? <a className="rf-point-entry" href={point.href} target="_blank" rel="noopener noreferrer">{content}</a>
                : <Link className="rf-point-entry" href={point.href}>{content}</Link>
              : <div className="rf-point-entry">{content}</div>}</li>;
          })}</ul>
        </Panel>}
      </div>}

      {gallery.length > 0 && <section className="rf-gallery" aria-label="Galerie foto">
        <PhotoGallery photos={gallery} variant="route"/>
      </section>}

      {(preparation.length > 0 || universe || tip || planningNote) && <div className={`rf-row rf-prep-grid${tip ? " rf-with-tip" : ""}`}>
        {preparation.length > 0 && <Panel title="Pregătire și echipament" className="rf-preparation">
          <Backpack aria-hidden="true"/>
          <div>{preparation.map((block, index) => <p key={index}>{block.text}</p>)}</div>
        </Panel>}
        {universe && <Panel title={discipline ? `Build Your Kit – ${discipline}` : "Build Your Kit"} className="rf-kit">
          {universe.slug === "velo" && kitActivity === "mtb" && <Image className="rf-kit-image" unoptimized width={1000} height={667} src="/assets/adventure/velo/mtb-kit-illustration.webp" alt=""/>}
          <Link href={kit} className="rf-button rf-primary">Configurează echipamentul <ArrowRight aria-hidden="true"/></Link>
        </Panel>}
        {tip ? <Panel title="Sfatul lui Nea Gică" className="rf-tip">
          <Image src={neaGicaPortrait} alt="" width={100} height={100}/>
          <div><h3>{tip.headline}</h3><p>{tip.content}</p></div>
        </Panel> : planningNote && <Panel title={planningNote.heading ?? "Când merită planificată"}><p>{planningNote.text}</p></Panel>}
      </div>}

      {(related.length > 0 || guides.length > 0) && <div className="rf-row rf-related-grid">
        {related.length > 0 && <Panel title="Trasee similare"><ul className="rf-similar">{related.map((link, index) => {
          const record = routes[index].data;
          const category = record?.disciplines?.[0]?.discipline;
          const routeDistance = record && distance(record);
          const routeDuration = record && duration(record);
          return <li key={link.slug}><Link className="rf-route-card" href={detailHref("route", link.slug)}>
            {record?.hero && <Image className="rf-route-cover" unoptimized width={320} height={160} src={mediaHref(record.hero)} alt=""/>}
            {category && <span className="rf-discipline" data-discipline={category.toLowerCase()}>{category}</span>}
            <div className="rf-route-card-copy"><h3>{link.title}</h3><span>
              {[routeDistance, routeDuration].filter(Boolean).join(" · ")}
              <ArrowRight aria-hidden="true"/>
            </span></div>
          </Link></li>;
        })}</ul></Panel>}
        {guides.length > 0 && <Panel title="Articole relevante"><ul className="rf-readings">{guides.map(guide => <li key={guide.id}>
          <Link href={detailHref("article", guide.slug)}>
            {guide.hero && <Image src={guide.hero.href} unoptimized width={100} height={60} alt=""/>}
            <span><strong>{guide.title}</strong><small><Clock3 aria-hidden="true"/> {guide.minutes} min citire</small></span>
            <ArrowRight aria-hidden="true"/>
          </Link>
        </li>)}</ul></Panel>}
      </div>}
      {(faq.length > 0 || hasMedia || other.length > 0) && <Panel title="Mai multe informații">
        {faq.map((block, index) => <div key={index}>{block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p></div>)}
        {hasMedia && <p className="rf-source-links">{item.media.filter(media => media.role === "video" && media.reference).map(media =>
          <a key={media.id} href={media.reference!} target="_blank" rel="noopener noreferrer">{media.caption ?? "Vezi materialul video"}</a>)}</p>}
        {other.length > 0 && <p className="rf-source-links">{other.map(entry =>
          <Link key={entry.slug} href={detailHref(entry.kind, entry.slug)}>{entry.title}</Link>)}</p>}
      </Panel>}
      {children}
    </div>
  </main>;
}
