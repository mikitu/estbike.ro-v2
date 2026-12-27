import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUp, Backpack, Bike, CalendarDays, ChevronRight, Clock3, Gauge, MapPin, Mountain, Repeat2, Route, Settings, Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import type { PublicAdventureRecord } from "../../../../packages/api-client/adventure";
import { universeHref } from "../../lib/adventure";
import { adventureRead, detailHref, mediaHref } from "../../lib/adventure-hub";
import { kitHref } from "../../lib/kit/config";
import { findPublishedDailyTips, neaGicaPortrait } from "../../lib/nea-gica";
import { CollectionMap, type MapMarker } from "./collection";
import { ElevationProfile, estimate, kilometers, list, minutes, routeSourceLinks } from "./route-detail";
import { RouteFeatureActions, RouteMapZoom } from "./route-feature-controls";
import "./route-feature.css";

const seasonNames: Record<string, string> = { primavara: "Primăvară", vara: "Vară", toamna: "Toamnă", iarna: "Iarnă" };
const routeTypes: Record<string, string> = { loop: "Circuit", point_to_point: "Punct la punct", out_and_back: "Dus–întors" };
const routeLevels: Record<string, string> = { easy: "Ușor", moderate: "Mediu", medium: "Mediu", hard: "Dificil", difficult: "Dificil" };
const metres = new Intl.NumberFormat("ro-RO");

function distance(item: PublicAdventureRecord) {
  const { details } = item;
  return !item.editorialConcept && typeof details.distanceMeters === "number"
    ? kilometers(details.distanceMeters) : estimate(details.planningDistanceMeters, kilometers);
}

function duration(item: PublicAdventureRecord) {
  const { details } = item;
  return !item.editorialConcept && typeof details.durationMinutes === "number"
    ? minutes(details.durationMinutes) : estimate(details.planningDurationMinutes, minutes);
}

function Panel({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return <section className={["rf-panel", className].filter(Boolean).join(" ")}>
    <h2 className="rf-heading">{title}</h2>{children}
  </section>;
}

export async function RouteFeature({ item, regionalIllustration }: {
  item: PublicAdventureRecord;
  regionalIllustration?: { src: string; alt: string };
}) {
  const details = item.details;
  const text = (value: unknown) => typeof value === "string" ? value : undefined;
  const level = (value: unknown) => typeof value === "string" ? routeLevels[value] ?? value : undefined;
  const elevation = (value: unknown) => typeof value === "number" ? `${metres.format(value)} m` : undefined;
  const geometry = item.editorialConcept ? null : item.geometry;
  const profile = geometry && item.elevationProfile;
  const sources = routeSourceLinks(item.blocks);
  const officialGpx = sources.find(source => new URL(source.href).pathname.endsWith(".gpx"));
  const sourceLinks = sources.filter(source => source !== officialGpx);
  const destinations = item.linkedDestinations ?? [];
  const destination = destinations.find(entry => entry.position) ?? destinations[0];
  const discipline = item.disciplines?.[0]?.discipline;
  const routeType = typeof details.type === "string" ? routeTypes[details.type] : undefined;
  const surface = list(details.surfaces);
  const region = destination?.region ?? destination?.title;
  const season = list(details.seasons).map(value => seasonNames[value] ?? value).join(" · ");
  const path = detailHref("route", item.slug);
  const mapHref = `/adventure-map?traseu=${encodeURIComponent(item.slug)}`;
  const mapPoint = geometry?.coordinates[0]?.[0] ?? (destination?.position ? [destination.position.longitude, destination.position.latitude] : undefined);
  const marker: MapMarker | undefined = mapPoint ? {
    id: item.id, number: 1, title: geometry ? item.title : destination.title, href: mapHref,
    point: mapPoint, route: geometry ? { geometry } : undefined,
  } : undefined;
  const publishedGallery = item.media.filter(media => media.role === "gallery").map(media => ({
    src: mediaHref(media), alt: media.alt ?? media.caption ?? item.title,
    caption: [media.caption, media.credit, media.illustrative && "Imagine ilustrativă"].filter(Boolean).join(" · "),
  }));
  const intro = item.blocks.find(block => block.type === "introduction");
  const expectations = item.blocks.find(block => block.type === "expectations");
  const seasonalNote = item.blocks.find(block => block.type === "highlights");
  const accessNotes = item.blocks.filter(block => block.type === "practical" || block.type === "safety");
  const preparation = item.blocks.filter(block => block.type === "equipment");
  const stages = Array.isArray(details.stages) ? details.stages.filter((stage): stage is { title: string; description: string } =>
    !!stage && typeof stage === "object" && typeof stage.title === "string" && typeof stage.description === "string") : [];
  const points = Array.isArray(details.points) ? details.points.filter((point): point is { name: string; description?: string } =>
    !!point && typeof point === "object" && typeof point.name === "string") : [];
  const facts = [
    { label: "Zonă", value: region, Icon: MapPin },
    { label: !item.editorialConcept && typeof details.distanceMeters === "number" ? "Distanță" : "Distanță orientativă", value: distance(item), Icon: Route },
    { label: "Urcare cumulată", value: geometry ? elevation(details.elevationGainMeters) : undefined, Icon: ArrowUp },
    { label: "Altitudine maximă", value: geometry ? elevation(details.maximumElevationMeters) : undefined, Icon: Mountain },
    { label: "Durată estimată", value: duration(item), Icon: Clock3 },
    { label: "Dificultate", value: level(details.difficulty), Icon: Gauge, accent: true },
    { label: "Tip traseu", value: routeType ? [discipline, routeType].filter(Boolean).join(" · ") : discipline, Icon: Repeat2 },
  ].filter(fact => fact.value);
  const technical = [
    { label: "Nivel fizic", value: level(details.difficulty), Icon: Zap },
    { label: "Nivel tehnic", value: level(details.technicalDifficulty), Icon: Settings },
    { label: "Sezon sugerat", value: season, Icon: CalendarDays },
    { label: "Disciplină", value: discipline, Icon: Bike },
  ].filter(fact => fact.value);
  const related = item.related.filter(row => row.kind === "route").slice(0, 3);
  const [tips, routes] = await Promise.all([
    findPublishedDailyTips(new Set(item.dailyTipIds ?? [])),
    Promise.all(related.map(link => adventureRead(client => client.detail("route", link.slug)))),
  ]);
  const tip = tips.values().next().value;
  const hero = item.hero ? mediaHref(item.hero) : undefined;
  // Keep the existing regional illustrations available until there is a published gallery.
  const illustrations = regionalIllustration ? [
    ...(hero && item.hero?.illustrative ? [{ src: hero, alt: item.hero.alt ?? item.title }] : []),
    regionalIllustration,
  ].map(photo => ({ ...photo, caption: "Imagine ilustrativă" })) : [];
  const gallery = publishedGallery.length ? publishedGallery : illustrations;
  const kit = kitHref({ univers: "velo", activitate: discipline?.toLowerCase() === "mtb" ? "mtb" : undefined, sursa: "adventure_hub" });

  return <main className="route-feature" id="continut">
    <header className="rf-hero">
      {hero && <div className="rf-hero-image" style={{ backgroundImage: `url(${JSON.stringify(hero)})` }}/>}
      <div className="rf-shell rf-hero-copy">
        <nav className="rf-breadcrumb" aria-label="Navigare">
          <Link href="/adventure-hub">Adventure Hub</Link><ChevronRight aria-hidden="true"/>
          <Link href={universeHref("velo")}>Universul Biciclete</Link><ChevronRight aria-hidden="true"/>
          <Link href="/descopera/trasee-velo">Trasee &amp; experiențe</Link><ChevronRight aria-hidden="true"/>
          <span aria-current="page">{item.title}</span>
        </nav>
        {discipline && <span className="rf-discipline">{discipline}</span>}
        <h1>{item.title}</h1>
        <p>{item.summary}</p>
        <RouteFeatureActions id={item.id} title={item.title} href={path} mapHref={marker ? "#harta-traseului" : undefined}
          gpxHref={geometry && item.gpxMediaId ? `/adventure-media/${item.gpxMediaId}` : undefined}
          officialGpxHref={geometry ? officialGpx?.href : undefined}/>
      </div>
    </header>

    <div className="rf-shell rf-body">
      {facts.length > 0 && <dl className="rf-facts" aria-label="Datele traseului">
        {facts.map(({ label, value, Icon, accent }) => <div key={label}>
          <Icon aria-hidden="true" data-accent={accent}/><dt>{label}</dt><dd data-accent={accent}>{value}</dd>
        </div>)}
      </dl>}

      <div className="rf-row rf-overview">
        <section className="rf-about">
          <h2 className="rf-heading">Despre traseu</h2>
          {intro && <p>{intro.text}</p>}
          {expectations && <p>{expectations.text}</p>}
          {item.hero?.illustrative && <small>Imagine ilustrativă</small>}
        </section>
        {marker && <section className="rf-map" id="harta-traseului" aria-label={geometry ? "Harta traseului" : "Reperul propunerii de tură"}>
          <RouteMapZoom>
            <div className="rf-map-image"><CollectionMap rows={[marker]} tracks={Boolean(geometry)} variant={geometry ? "route" : "preview"}
              label={geometry ? "Harta traseului" : "Destinația asociată"} relief="/assets/editorial/relief-ro.webp"/></div>
          </RouteMapZoom>
          <Link href={mapHref} className="rf-map-label"><MapPin aria-hidden="true"/>
            <span>{marker.title}<small>{geometry ? "Adventure Map" : "Reper de planificare"}</small></span><ArrowRight aria-hidden="true"/>
          </Link>
        </section>}
        {(surface.length > 0 || accessNotes.length > 0 || profile) && <Panel
          title={profile ? "Profil de altitudine" : surface.length ? "Suprafață și acces" : "Planificarea traseului"} className="rf-surface">
          {profile && <ElevationProfile lines={profile}/>}
          {profile ? <>
            {surface.length > 0 && <p className="rf-profile-surface"><strong>Suprafață</strong> {surface.join(" · ")}</p>}
            {accessNotes.length > 0 && <details className="rf-access-notes"><summary>Acces și pregătire</summary>
              {accessNotes.map((block, index) => <p key={index}>{block.text}</p>)}
            </details>}
          </> : <>
            {surface.length > 0 && <ul>{surface.map(value => <li key={value}>{value}</li>)}</ul>}
            {accessNotes.map((block, index) => <div key={index}>
              {block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p>
            </div>)}
          </>}
          {sourceLinks.length > 0 && <p className="rf-source-links">{sourceLinks.map(source => <a key={source.href}
            href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a>)}</p>}
        </Panel>}
      </div>

      <div className="rf-row rf-detail-grid">
        {technical.length > 0 && <Panel title="Detalii tehnice" className="rf-technical">
          <dl>{technical.map(({ label, value, Icon }) => <div key={label}><Icon aria-hidden="true"/><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {text(details.assessmentSource) && <small>{text(details.assessmentSource)}</small>}
        </Panel>}
        {stages.length > 0 && <Panel title={item.editorialConcept ? "Etape propuse" : "Etape principale"}>
          <ol className="rf-timeline">{stages.map(stage => <li key={stage.title}><h3>{stage.title}</h3><p>{stage.description}</p></li>)}</ol>
        </Panel>}
        {points.length > 0 && <Panel title="Puncte de interes">
          <ul className="rf-points">{points.map(point => <li key={point.name}><MapPin aria-hidden="true"/><div><h3>{point.name}</h3>{point.description && <p>{point.description}</p>}</div></li>)}</ul>
        </Panel>}
      </div>

      {gallery.length > 0 && <section className={`rf-gallery${publishedGallery.length ? "" : " rf-gallery-illustrative"}`}
        aria-label={publishedGallery.length ? "Galerie foto" : "Ilustrații din biblioteca EST BIKE"}>{gallery.map(media => <figure key={media.src}>
        <a href={media.src}><Image unoptimized width={360} height={200} src={media.src} alt={media.alt}/></a>
        {media.caption && <figcaption>{media.caption}</figcaption>}
      </figure>)}</section>}

      <div className={`rf-row rf-prep-grid${tip || seasonalNote ? " rf-with-tip" : ""}`}>
        {preparation.length > 0 && <Panel title="Pregătire și echipament" className="rf-preparation">
          <Backpack aria-hidden="true"/>
          <div>{preparation.map((block, index) => <p key={index}>{block.text}</p>)}</div>
        </Panel>}
        <Panel title={discipline ? `Build Your Kit – ${discipline}` : "Build Your Kit"} className="rf-kit">
          <Image className="rf-kit-image" unoptimized width={1000} height={667} src="/assets/adventure/velo/mtb-kit-illustration.webp" alt=""/>
          <Link href={kit} className="rf-button rf-primary">Configurează echipamentul <ArrowRight aria-hidden="true"/></Link>
        </Panel>
        {tip ? <Panel title="Sfatul lui Nea Gică" className="rf-tip">
          <Image src={neaGicaPortrait} alt="" width={100} height={100}/>
          <div><h3>{tip.headline}</h3><p>{tip.content}</p></div>
        </Panel> : seasonalNote && <Panel title={seasonalNote.heading ?? "Când merită planificată"}><p>{seasonalNote.text}</p></Panel>}
      </div>

      <div className="rf-row rf-related-grid">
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
        {Boolean(item.guides?.length) && <Panel title="Articole relevante"><ul className="rf-readings">{item.guides?.map(guide => <li key={guide.id}>
          <Link href={detailHref("article", guide.slug)}>
            {guide.hero && <Image src={guide.hero.href} unoptimized width={100} height={60} alt=""/>}
            <span><strong>{guide.title}</strong><small><Clock3 aria-hidden="true"/> {guide.minutes} min citire</small></span>
            <ArrowRight aria-hidden="true"/>
          </Link>
        </li>)}</ul></Panel>}
      </div>
    </div>
  </main>;
}
