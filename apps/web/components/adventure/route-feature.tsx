import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUp, Backpack, Bike, CalendarDays, ChevronRight, Clock3, Gauge, MapPin, Mountain, Repeat2, Route, Settings, Zap,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { PublicAdventureRecord } from "../../../../packages/api-client/adventure";
import { universes, universeHref } from "../../lib/adventure";
import { adventureRead, browseHref, detailHref, mediaHref, publicRoutePoints, routePhotoCreditPrefix, routePointPhoto, routeSourceLinks, type RoutePoint } from "../../lib/adventure-hub";
import { resolveRouteKit } from "../../lib/kit/route-kit";
import { findPublishedDailyTips, neaGicaPortrait } from "../../lib/nea-gica";
import { PhotoGallery } from "../editorial/controls";
import { CollectionMap, type MapMarker } from "./collection";
import { ElevationProfile, estimate, kilometers, list, minutes, officialRouteGpx } from "./route-detail";
import { RouteFeatureActions, RouteMapZoom } from "./route-feature-controls";
import { RouteMapAttribution } from "./route-region-map";
import { getVeloPlanningLine, getVeloPlanningRelief } from "./velo-planning-lines";
import "./route-feature.css";

const seasonNames: Record<string, string> = { primavara: "Primăvară", vara: "Vară", toamna: "Toamnă", iarna: "Iarnă" };
const routeTypes: Record<string, string> = { loop: "Circuit", point_to_point: "Punct la punct", out_and_back: "Dus–întors" };
const routeLevels: Record<string, string> = { easy: "Ușor", moderate: "Mediu", medium: "Mediu", hard: "Dificil", difficult: "Dificil" };
const metres = new Intl.NumberFormat("ro-RO");
const normalized = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase("ro");
const displaySeason = (value: string) => seasonNames[value] ?? value;
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
function heroPosition(value: unknown) {
  if (!value || typeof value !== "object" || !("x" in value) || !("y" in value)) return;
  const { x, y } = value;
  if (finite(x) && finite(y) && x >= 0 && x <= 100 && y >= 0 && y <= 100) {
    return `${x}% ${y}%`;
  }
}

const positionTuple = (point: NonNullable<RoutePoint["position"]>) => [point.longitude, point.latitude];
type Stage = { title: string; description: string };
type RouteFact = { label: string; value: string | undefined; Icon: LucideIcon; accent?: boolean; secondary?: string };

function distance(item: PublicAdventureRecord) {
  const { details } = item;
  return finite(details.distanceMeters) ? kilometers(details.distanceMeters) : estimate(details.planningDistanceMeters, kilometers);
}

function duration(item: PublicAdventureRecord) {
  const { details } = item;
  const format = (value: number) => minutes(value).replaceAll(" ", "\u00a0");
  return finite(details.durationMinutes) ? format(details.durationMinutes) : estimate(details.planningDurationMinutes, format);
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

function RouteAccess({ access }: { access: NonNullable<PublicAdventureRecord["routeAccess"]> }) {
  if (access.status === "confirmed") {
    const date = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: "UTC" })
      .format(new Date(access.confirmedAt));
    return <div className="rf-practical">
      <p>Acces confirmat de {access.institution} la <time dateTime={access.confirmedAt}>{date}</time>.</p>
      {access.conditions && <p>{access.conditions}</p>}
    </div>;
  }

  const message = {
    unconfirmed: "Accesul pe întregul traseu nu este confirmat.",
    partial: "Accesul este confirmat doar pe o parte din traseu.",
    expired: "Confirmarea accesului a expirat.",
  }[access.status];
  const authority = access.authority;
  return <div className="rf-practical">
    <p>{message}</p>
    {authority && <>
      <p>Pentru verificare, contactează {authority.institution}.</p>
      <p className="rf-source-links">
        <a href={`tel:${authority.phone.replace(/[^+\d]/g, "")}`}>{authority.phone}</a>
        <a href={authority.website} target="_blank" rel="noopener noreferrer">Site oficial</a>
      </p>
    </>}
  </div>;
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
  const previewVelo = item.editorialConcept && !item.isDemo && item.universes.includes("velo");
  const planned = previewVelo ? getVeloPlanningLine(item.slug) : undefined;
  const planningSegments = planned ? planned.segments ?? [planned.coordinates] : undefined;
  const planningRelief = previewVelo ? getVeloPlanningRelief(item.slug) : undefined;
  const itinerary = planned?.stops?.map(stop => stop.name).join(" – ");
  const itineraryNotes = details.type ? [] : planned?.notes ?? [];
  const routeAccess = planned && !details.type && item.routeAccess?.status === "confirmed" ? undefined : item.routeAccess;
  const profile = geometry ? item.elevationProfile : null;
  const sources = routeSourceLinks(item.blocks);
  const officialGpx = officialRouteGpx(sources);
  const elevationEstimate = sources.some(source => /altimetrie estimată/i.test(source.label)) ? "Estimare" : undefined;
  const destinations = item.linkedDestinations ?? [];
  const destination = destinations.find(entry => entry.position) ?? destinations[0];
  const universe = universes.find(entry => entry.slug === item.universes[0]);
  const discipline = item.disciplines?.find(entry => entry.universe === universe?.slug)?.discipline;
  const kit = universe && discipline ? resolveRouteKit(universe.slug, discipline) : undefined;
  const typeKey = typeof details.type === "string" ? details.type : planned?.mapKind;
  const routeType = typeKey ? routeTypes[typeKey] : undefined;
  const surface = [...new Set(planned?.surfaces ?? list(details.surfaces))];
  const region = destination?.region ?? destination?.title;
  const season = list(details.seasons).map(displaySeason).join(" · ");
  const path = detailHref("route", item.slug);
  const mapHref = `/adventure-map?traseu=${encodeURIComponent(item.slug)}`;
  const routeListHref = universe?.slug === "velo" ? "/descopera/trasee-velo" : browseHref({ kind: "route", universe: universe?.slug });
  const hero = item.hero ? mediaHref(item.hero) : fallbackImage;
  const focal = item.hero ? heroPosition(details.heroFocalPoint) : undefined;
  const galleryEntries = item.media.filter((media, index, all) =>
    media.role === "gallery" && mediaHref(media) !== hero && all.findIndex(candidate => mediaHref(candidate) === mediaHref(media)) === index);
  const gallery = galleryEntries.map(media => ({
    src: mediaHref(media), alt: media.alt ?? media.caption ?? item.title,
    caption: [media.caption, media.credit].flatMap(value => value?.split(" · ") ?? []).filter(value => !/^(?:(?:imagin[ei]|fotografi[ei])\s+)?(?:ilustrativ[ăae]?|demo|demonstrativ[ăae]?)$/i.test(value.trim())).join(" · "),
  }));
  const intro = item.blocks.find(block => block.type === "introduction");
  const expectations = item.blocks.find(block => block.type === "expectations");
  const highlights = item.blocks.filter(block => block.type === "highlights");
  const practical = item.blocks.filter(block => block.type === "practical");
  const safety = item.blocks.filter(block => block.type === "safety");
  const preparation = item.blocks.filter(block => block.type === "equipment");
  const faq = item.blocks.filter(block => block.type === "faq");
  const stages = Array.isArray(details.stages) ? details.stages.filter(isStage) : [];
  const mapTitle = planned?.stops?.[0]?.name ?? destination?.title ?? item.title;
  const primary = geometry?.coordinates[0]?.[0] ?? planned?.coordinates[0] ?? (destination?.position ? positionTuple(destination.position) : undefined);
  const markers: MapMarker[] = primary ? [{ id: item.id, number: 1, title: mapTitle, href: mapHref,
    point: primary, route: geometry ? { geometry } : undefined }] : [];
  const points = publicRoutePoints(details).map((point, index) => {
    const source = sources.find(source => normalized(source.label) === normalized(point.name));
    const linked = destinations.find(entry => normalized(entry.title) === normalized(point.name));
    const photo = routePointPhoto(item.media, point.name);
    const markerHref = point.position ? `${mapHref}&reper=${index + 1}#harta` : undefined;
    if (point.position && markerHref) {
      const position = positionTuple(point.position);
      if (position[0] === primary?.[0] && position[1] === primary?.[1]) {
        markers[0].href = markerHref;
      } else {
        markers.push({ id: `${item.id}-poi-${index}`, number: markers.length + 1, title: point.name,
          point: position, href: markerHref });
      }
    }
    return { ...point, photo, source, href: markerHref ?? (linked ? detailHref("destination", linked.slug) : source?.href) };
  });
  for (const target of destinations) {
    if (target === destination || !target.position || markers.some(marker => normalized(marker.title) === normalized(target.title))) continue;
    markers.push({ id: target.id, number: markers.length + 1, title: target.title, point: positionTuple(target.position),
      href: detailHref("destination", target.slug) });
  }
  const mapLabel = planned ? "Traseu orientativ – " + item.title
    : geometry ? "Harta traseului" : "Harta destinației și a reperelor";
  const mapLegend = planned ? ["Traseu orientativ", routeType?.toLocaleLowerCase("ro")].filter(Boolean).join(" · ")
    : geometry ? "Adventure Map" : "Repere geografice";
  const photoCredits = sources.filter(source => source.label.startsWith(routePhotoCreditPrefix));
  const sourceLinks = sources.filter(source => source !== officialGpx && !photoCredits.includes(source)
    && !points.some(point => point.source === source));
  const distances = stageDistances([...points, ...destinations.map(entry => ({ name: entry.title, position: entry.position ?? undefined }))], geometry, profile);
  const routeFacts = [
    { label: "Zonă", value: region, Icon: MapPin },
    { label: finite(details.distanceMeters) ? "Distanță" : "Distanță orientativă", value: planned?.distanceMeters && !details.type
      ? "≈ " + kilometers(Math.round(planned.distanceMeters / 100) * 100) : distance(item), Icon: Route },
    { label: "Urcare cumulată", value: elevation(details.elevationGainMeters), Icon: ArrowUp, secondary: elevationEstimate },
    { label: "Altitudine maximă", value: elevation(details.maximumElevationMeters), Icon: Mountain, secondary: elevationEstimate },
    { label: "Durată estimată", value: duration(item), Icon: Clock3 },
    { label: "Dificultate", value: level(details.difficulty), Icon: Gauge, accent: true },
    { label: "Tip traseu", value: routeType ? [discipline, routeType].filter(Boolean).join(" · ") : discipline, Icon: Repeat2 },
  ].filter(fact => fact.value);
  const electric = typeof details.electricSuitability === "boolean"
    ? details.electricSuitability ? "Potrivit" : "Nepotrivit"
    : undefined;
  const seasonFact = { label: "Sezon sugerat", value: season, Icon: CalendarDays };
  const electricFact = { label: "Asistență electrică", value: electric, Icon: Zap };
  const compactFacts = routeFacts.length <= 4;
  const facts: RouteFact[] = compactFacts ? [...routeFacts, seasonFact, electricFact].filter(fact => fact.value) : routeFacts;
  const technical = [
    { label: "Dificultate", value: level(details.difficulty), Icon: Zap },
    { label: "Nivel tehnic", value: level(details.technicalDifficulty), Icon: Settings },
    ...(compactFacts ? [] : [
      seasonFact,
      { label: universe?.slug === "velo" ? "Potrivire bicicletă" : "Disciplină", value: discipline, Icon: universe?.slug === "velo" ? Bike : Route },
      { label: "Tip traseu", value: routeType, Icon: Repeat2 },
      electricFact,
    ]),
  ].filter(fact => fact.value);
  const related = item.related.filter(row => row.kind === "route").slice(0, 3);
  const guides = (item.guides ?? []).slice(0, 3);
  const other = item.related.filter(row => row.kind === "destination" || row.kind === "experience");
  const videos = item.media.filter(media => media.role === "video" && media.reference);
  const [tips, routes] = await Promise.all([
    findPublishedDailyTips(new Set(item.dailyTipIds ?? [])),
    Promise.all(related.map(link => adventureRead(client => client.detail("route", link.slug)))),
  ]);
  const tip = tips.values().next().value;
  const planningNote = !tip ? highlights[0] : undefined;
  const overviewHighlights = planningNote ? highlights.slice(1) : highlights;
  const hasAbout = Boolean(intro || expectations || overviewHighlights.length || other.length || faq.length);
  const hasAccess = Boolean(surface.length || practical.length || safety.length || profile || sourceLinks.length || itineraryNotes.length || routeAccess);
  const compactAccess = hasAbout && markers.length > 0 && hasAccess && !profile && !practical.length
    && !safety.length && !sourceLinks.length && !itineraryNotes.length && !routeAccess && surface.length === 1;

  return <main className="route-feature" id="continut">
    <header className="rf-hero">
      <div className="rf-hero-image" style={{
        backgroundImage: `url(${JSON.stringify(hero)})`,
        "--rf-hero-position": focal,
      } as CSSProperties}/>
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
          officialGpxHref={planned || (item.routeAccess && !geometry) ? undefined : officialGpx?.href}/>
      </div>
    </header>

    <div className="rf-shell rf-body">
      {facts.length > 0 && <dl className="rf-facts" aria-label="Datele traseului">
        {facts.map(({ label, value, Icon, accent, secondary }) => <div key={label}>
          <Icon aria-hidden="true" data-accent={accent}/><dt>{label}</dt><dd data-accent={accent}>{value}
            {secondary && <small className="rf-fact-secondary">{secondary}</small>}</dd>
        </div>)}
      </dl>}

      {(hasAbout || markers.length > 0 || hasAccess) &&
        <div className="rf-row rf-overview" data-compact-access={compactAccess || undefined}>
          {hasAbout && <section className="rf-about">
            <h2 className="rf-heading">Despre traseu</h2>
            {intro && <p>{intro.text}</p>}
            {itinerary && !details.type && <p><strong>Parcurs propus</strong> · {itinerary}</p>}
            {expectations && <p>{expectations.text}</p>}
            {overviewHighlights.map((block, index) => <p key={index}>{block.heading && <strong>{block.heading} · </strong>}{block.text}</p>)}
            {other.length > 0 && <p className="rf-source-links">{other.map(entry =>
              <Link key={`${entry.kind}/${entry.slug}`} href={detailHref(entry.kind, entry.slug)}>{entry.title}</Link>)}</p>}
            {faq.length > 0 && <details className="rf-access-notes">
              <summary>Întrebări despre traseu</summary>
              {faq.map((block, index) => <div key={index}>
                {block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p>
              </div>)}
            </details>}
          </section>}
          {markers.length > 0 && <section className="rf-map" id="harta-traseului" aria-label={mapLabel} data-planning-map={planned ? "" : undefined}>
            <RouteMapZoom>
              <div className="rf-map-image"><CollectionMap rows={markers} tracks={Boolean(geometry)} variant="route"
                label={mapLabel} planningSegments={planningSegments} planningRelief={planningRelief} relief="/assets/adventure/maps/romania-relief.webp"/></div>
            </RouteMapZoom>
            <a href={mapHref + "#harta"} className="rf-map-label"><MapPin aria-hidden="true"/>
              <span>{planned ? "Adventure Map" : mapTitle}<small>{mapLegend}</small></span><ArrowRight aria-hidden="true"/>
            </a>
            <RouteMapAttribution markers={markers} tracks={Boolean(geometry)} planningSegments={planningSegments} planningRelief={planningRelief}/>
          </section>}
          {hasAccess && <Panel title={profile ? "Profil de altitudine" : surface.length
            ? practical.length || safety.length || sourceLinks.length || itineraryNotes.length || routeAccess ? "Suprafață și acces" : "Suprafață"
            : "Acces"} className="rf-surface">
            {profile && <ElevationProfile lines={profile}/>}
            {surface.length > 0 && (profile ? <p className="rf-profile-surface"><strong>Suprafață</strong> {surface.join(" · ")}</p> :
              <ul>{surface.map(entry => <li key={entry}>{entry}</li>)}</ul>)}
            {routeAccess && <RouteAccess access={routeAccess}/>}
            {itineraryNotes.length > 0 && <div className="rf-practical">
              {itineraryNotes.map(note => <p key={note}>{note}</p>)}
            </div>}
            {practical.length > 0 && <div className="rf-practical">
              {practical.map((block, index) => <p key={index}>{block.text}</p>)}
            </div>}
            {safety.length > 0 && <details className="rf-access-notes"><summary>Siguranță pe traseu</summary>
              {safety.map((block, index) => <p key={index}>{block.text}</p>)}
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
            const external = point.href?.startsWith("https:");
            return <li key={index}>{point.href
              ? point.position || external
                ? <a className="rf-point-entry" href={point.href} target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}>{content}</a>
                : <Link className="rf-point-entry" href={point.href}>{content}</Link>
              : <div className="rf-point-entry">{content}</div>}</li>;
          })}</ul>
        </Panel>}
      </div>}

      {(gallery.length > 0 || photoCredits.length > 0 || videos.length > 0) && <section className="rf-gallery" aria-label="Media de pe traseu">
        {gallery.length > 0 && <PhotoGallery photos={gallery} variant="route"/>}
        {videos.length > 0 && <p className="rf-source-links">{videos.map(media =>
          <a key={media.id} href={media.reference!} target="_blank" rel="noopener noreferrer">{media.caption ?? "Vezi materialul video"}</a>)}</p>}
        {photoCredits.length > 0 && <details className="rf-access-notes rf-photo-credits">
          <summary>Credite foto</summary>
          <p className="rf-source-links">{photoCredits.map(source => <a key={source.href} href={source.href}
            target="_blank" rel="noopener noreferrer">{source.label.slice(routePhotoCreditPrefix.length)}</a>)}</p>
        </details>}
      </section>}

      {(preparation.length > 0 || kit || tip || planningNote) && <div className={`rf-row rf-prep-grid${tip ? " rf-with-tip" : ""}`}>
        {preparation.length > 0 && <Panel title="Pregătire și echipament" className="rf-preparation">
          <Backpack aria-hidden="true"/>
          <div>{preparation.map((block, index) => <p key={index}>{block.text}</p>)}
            {kit && !kit.photo && <Link className="rf-kit-inline" href={kit.href}>Configurează echipamentul <ArrowRight aria-hidden="true"/></Link>}
          </div>
        </Panel>}
        {kit?.photo && <Panel title={`Build Your Kit – ${kit.label}`} className="rf-kit">
          <Image className="rf-kit-image" unoptimized
            src={kit.photo.src} alt={kit.photo.alt} width={kit.photo.width} height={kit.photo.height} data-fit={kit.photo.fit}/>
          <Link href={kit.href} className="rf-button rf-primary">Configurează echipamentul <ArrowRight aria-hidden="true"/></Link>
        </Panel>}
        {kit && !kit.photo && preparation.length === 0 && <div className="rf-panel">
          <Link className="rf-kit-inline" href={kit.href}>Configurează echipamentul <ArrowRight aria-hidden="true"/></Link>
        </div>}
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
      {children}
    </div>
  </main>;
}
