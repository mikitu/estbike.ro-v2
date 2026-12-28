import Link from "next/link";
import {
  ArrowRight, ArrowUp, Bike, CalendarDays, CarFront, Check, ChevronRight, Compass, Footprints, ImageIcon,
  Map as MapIcon, MapPin, Mountain, Play, Snowflake, Sprout, TentTree, Trees, TriangleAlert, Utensils, BedDouble, Waves,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { adventureUniverseNames, browseHref, detailHref } from "../../lib/adventure-hub";
import {
  destinationDetails, destinationMedia, destinationPoints, type DestinationDetails, type DestinationRecord, type DestinationRelation,
} from "../../lib/adventure-destination";
import { mapEntryHref } from "../../lib/adventure-map";
import { PhotoGallery } from "../editorial/controls";
import { Photo } from "../visuals";
import { AdventureRouteCard } from "./adventure-route-card";
import "./adventure-discovery.css";
import "./destination-detail.css";

type Media = DestinationRecord["media"][number] & { sourceUrl?: string | null; licenseUrl?: string | null };
export type DestinationArticle = { id: string; slug: string; title: string; summary: string; hero?: { href: string; alt?: string } | null };
const formatNumber = new Intl.NumberFormat("ro-RO");
const preparation = {
  transport: { label: "Cum ajungi", Icon: CarFront },
  accommodation: { label: "Cazare", Icon: BedDouble },
  food: { label: "Mâncare și produse locale", Icon: Utensils },
  park_rules: { label: "Reguli în parc", Icon: TriangleAlert },
  access: { label: "Acces și restricții", Icon: MapPin },
  season: { label: "Când să mergi", Icon: CalendarDays },
};
const highlightIcons = { wildlife: Trees, geology: Mountain, culture: Compass, landscape: Mountain, history: Compass, heritage: TentTree };
const seasonIcons: Record<string, typeof Sprout> = {
  primavara: Sprout, vara: Waves, toamna: Trees, iarna: Snowflake,
};

function webHref(href: string, origin?: string) {
  return origin && href.startsWith("/") ? new URL(href, origin).href : href;
}

function Heading({ children, href }: { children: ReactNode; href?: string }) {
  return <div className="adest-heading">
    <h2 className="site-section-title">{children}</h2>
    {href && <Link href={href} className="adest-more">Vezi toate <ArrowRight aria-hidden="true"/></Link>}
  </div>;
}

function mediaPhoto(media: Media, origin?: string, sizes = "(max-width: 760px) 94vw, 35vw") {
  return <Photo src={destinationMedia(media, origin)} alt={media.alt ?? ""} sizes={sizes}/>;
}

function InformationStrip({ details }: { details: DestinationDetails }) {
  const { altitude } = details;
  const range = altitude?.minimumMeters !== undefined && altitude.maximumMeters !== undefined
    ? `${formatNumber.format(altitude.minimumMeters)} – ${formatNumber.format(altitude.maximumMeters)} m` : undefined;
  const settlement = altitude?.settlementMeters === undefined ? undefined : `${formatNumber.format(altitude.settlementMeters)} m`;
  const fields = [
    { Icon: MapPin, label: "Județ", value: details.county },
    { Icon: Mountain, label: details.nationalPark ? "Parc național" : "Regiune", value: details.nationalPark ?? details.region },
    { Icon: ArrowUp, label: range ? "Altitudine în zonă" : "Altitudinea localității", value: range ?? settlement,
      note: range && settlement ? `Localitate: ${settlement}` : undefined },
    { Icon: Trees, label: "Tip zonă", value: details.geographyType },
    { Icon: Bike, label: "Activități principale", value: details.activities?.join(" · ") },
    { Icon: CalendarDays, label: "Sezon recomandat", value: details.recommendedSeason || details.seasons?.join(" · ") },
  ].filter(({ value }) => value);
  if (!fields.length) return null;
  return <dl className="adest-facts adest-panel" aria-label="Informații despre destinație" style={{ "--adest-facts": fields.length } as CSSProperties}>
    {fields.map(({ Icon, label, value, note }) => <div key={label}>
      <Icon aria-hidden="true"/><div><dt>{label}</dt><dd>{value}{note && <small>{note}</small>}</dd></div>
    </div>)}
  </dl>;
}

function DestinationHero({ item, routes, mapHref, mediaOrigin, browseContextHref }: {
  item: DestinationRecord; routes: boolean; mapHref?: string; mediaOrigin?: string; browseContextHref: string;
}) {
  const { heroFocalPoint, subtitle } = destinationDetails(item);
  return <header className="adest-hero" data-photo={!!item.hero}>
    {item.hero && <div className="adest-hero-photo" style={{ "--adest-focus": heroFocalPoint ? `${heroFocalPoint.x}% ${heroFocalPoint.y}%` : undefined } as CSSProperties}>
      <Photo src={destinationMedia(item.hero, mediaOrigin)} alt={item.hero.alt ?? ""} sizes="100vw" preload/>
    </div>}
    <div className="adest-shell adest-hero-inner">
      <nav className="adest-crumb" aria-label="Navigare contextuală">
        <Link href={webHref("/adventure-hub", mediaOrigin)}>Adventure Hub</Link><ChevronRight aria-hidden="true"/>
        <Link href={webHref(browseContextHref, mediaOrigin)}>Destinații</Link><ChevronRight aria-hidden="true"/>
        <span aria-current="page">{item.title}</span>
      </nav>
      <div className="adest-hero-copy">
        <p className="adest-kicker">Destinație</p>
        <h1 className="site-page-title">{item.title}</h1>
        {subtitle && <p className="adest-subtitle">{subtitle}</p>}
        <p>{item.summary}</p>
        {(routes || mapHref) && <div className="adest-actions">
          {routes && <Link className="site-action site-action-primary" href="#trasee"><MapPin aria-hidden="true"/>Explorează traseele<ArrowRight aria-hidden="true"/></Link>}
          {mapHref && <Link className="site-action adest-secondary" href={webHref(mapHref, mediaOrigin)}><MapIcon aria-hidden="true"/>Vezi pe hartă</Link>}
        </div>}
      </div>
    </div>
  </header>;
}

function RegionalStory({ details, blocks }: { details: DestinationDetails; blocks: DestinationRecord["blocks"] }) {
  const story = details.regionalStory;
  const fallback = story ? [] : blocks.filter(block => block.type === "introduction" || block.type === "highlights" || block.type === "expectations");
  if (!story && !fallback.length && !details.regionalHighlights?.length) return null;
  return <section className="adest-story">
    <Heading>Povestea regiunii</Heading>
    {story && <p>{story}</p>}
    {fallback.map((block, index) => <div key={index}>
      {block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p>
    </div>)}
    {!!details.regionalHighlights?.length && <ul>{details.regionalHighlights.map(text => <li key={text}><Check aria-hidden="true"/>{text}</li>)}</ul>}
  </section>;
}

function FeaturedMedia({ photo, video, gallery, origin }: { photo?: Media; video?: Media; gallery: boolean; origin?: string }) {
  if (!photo && !video?.reference) return null;
  const href = video?.reference ?? (gallery ? "#galerie" : photo && destinationMedia(photo, origin));
  const label = video?.reference ? video.caption || "Vezi materialul video" : gallery ? "Explorează galeria" : "Deschide fotografia";
  const Icon = video?.reference ? Play : ImageIcon;
  return <figure className="adest-feature">
    <a href={href} aria-label={label} target={video?.reference ? "_blank" : undefined} rel={video?.reference ? "noopener noreferrer" : undefined}>
      {photo && mediaPhoto(photo, origin)}
      <span><Icon aria-hidden="true"/>{label}</span>
    </a>
  </figure>;
}

function PreparationRows({ rows }: { rows: NonNullable<DestinationDetails["preparation"]> }) {
  return <ul>{rows.map(({ kind, summary, text, url }) => {
    const { label, Icon } = preparation[kind];
    const content = <><Icon className="adest-prep-icon" aria-hidden="true"/><span><strong>{label}</strong><span>{summary}</span></span></>;
    return <li key={kind}>{text ? <details>
      <summary>{content}<ChevronRight className="adest-row-arrow" aria-hidden="true"/></summary>
      <p>{text}{url && <> <a href={url} target="_blank" rel="noopener noreferrer">Mai multe informații</a></>}</p>
    </details> : url ? <a href={url} target="_blank" rel="noopener noreferrer">{content}<ArrowRight className="adest-row-arrow" aria-hidden="true"/></a> :
      <div>{content}</div>}</li>;
  })}</ul>;
}

function VisitorPreparation({ rows }: { rows: NonNullable<DestinationDetails["preparation"]> }) {
  if (!rows.length) return null;
  const primary = rows.filter(row => row.kind !== "access" && row.kind !== "season");
  const additional = rows.filter(row => row.kind === "access" || row.kind === "season");
  const grouped = primary.length >= 3 && additional.length > 1;
  return <section className="adest-panel adest-preparation">
    <Heading>Pregătirea vizitei</Heading>
    <PreparationRows rows={grouped ? primary : rows}/>
    {grouped && <details className="adest-prep-more">
      <summary>Acces și sezon <ChevronRight className="adest-row-arrow" aria-hidden="true"/></summary>
      <PreparationRows rows={additional}/>
    </details>}
  </section>;
}

function LocalDiscovery({ item, points, mediaOrigin, mapHref }: { item: DestinationRecord; points: ReturnType<typeof destinationPoints>; mediaOrigin?: string; mapHref?: string }) {
  if (!points.length) return null;
  return <section className="adest-panel adest-discovery">
    <Heading>Ce descoperi în zonă</Heading>
    <ul>{(mapHref ? points.slice(0, 3) : points).map((point, index) => {
      const media = item.media.find(entry => entry.id === point.mediaId);
      const href = point.position && !item.isDemo ? webHref(mapEntryHref("destination", item.slug, point.slug ?? String(index + 1)), mediaOrigin) : undefined;
      const content = <>
        {media && <span className="adest-discovery-photo">{mediaPhoto(media, mediaOrigin, "100px")}</span>}
        <span className="adest-discovery-text"><strong>{point.name}</strong>{point.description && <span>{point.description}</span>}</span>
      </>;
      return <li key={point.slug ?? index}>{href ? <Link href={href}>{content}<ArrowRight className="adest-row-arrow" aria-hidden="true"/></Link> :
        <div>{content}</div>}</li>;
    })}</ul>
    {mapHref && points.length > 3 && <Link href={webHref(mapHref, mediaOrigin)} className="adest-more adest-discovery-map">Toate reperele pe hartă <ArrowRight aria-hidden="true"/></Link>}
  </section>;
}

function RouteCards({ item, routes, mediaOrigin }: { item: DestinationRecord; routes: DestinationRelation[]; mediaOrigin?: string }) {
  if (!routes.length) return null;
  return <section id="trasee" className="adest-panel adest-routes">
    <Heading href={webHref(browseHref({ kind: "route", destination: item.slug }), mediaOrigin)}>Trasee asociate</Heading>
    <div className="adest-card-grid" data-count={Math.min(3, routes.length)}>
      {routes.slice(0, 3).map(route => {
        const activity = route.details.activity;
        const disciplines = route.disciplines?.map(entry => entry.discipline) ?? [];
        return <AdventureRouteCard key={route.id} variant="destination" item={{
          ...route, kind: "route", disciplines: disciplines.length ? disciplines : typeof activity === "string" ? [activity] : [],
        }} href={webHref(detailHref("route", route.slug), mediaOrigin)}
          image={route.hero ? destinationMedia(route.hero, mediaOrigin) : undefined}/>;
      })}
    </div>
  </section>;
}

function SeasonCards({ items, origin }: { items: DestinationRelation[]; origin?: string }) {
  if (!items.length) return null;
  return <section className="adest-panel adest-seasons">
    <Heading href={webHref("/adventure-hub/adventure-365", origin)}>Colecții Adventure 365</Heading>
    <div className="adest-card-grid" data-count={Math.min(3, items.length)}>
      {items.map(item => {
        const season = typeof item.details.season === "string" ? item.details.season : item.slug;
        const Icon = seasonIcons[season] ?? CalendarDays;
        return <Link key={item.id} className="adest-mini-card" href={webHref(detailHref("season", item.slug), origin)}>
          {item.hero && <span className="adest-mini-photo">{mediaPhoto(item.hero, origin)}</span>}
          <span className="adest-mini-copy"><Icon aria-hidden="true"/><span><strong>{item.title}</strong>
            {!!item.universes.length && <span>{item.universes.map(value => adventureUniverseNames[value]).join(" · ")}</span>}</span></span>
        </Link>;
      })}
    </div>
  </section>;
}

function RegionalHighlights({ items, media, origin }: { items: NonNullable<DestinationDetails["highlights"]>; media: Media[]; origin?: string }) {
  return <div className="adest-highlights">{items.map(({ kind, title, text, mediaId }) => {
    const Icon = highlightIcons[kind];
    const photo = media.find(entry => entry.id === mediaId);
    return <section key={title} className="adest-panel adest-highlight" data-photo={!!photo}>
      {photo && mediaPhoto(photo, origin)}
      <div><h2><Icon aria-hidden="true"/>{title}</h2><p>{text}</p></div>
    </section>;
  })}</div>;
}

function RelationCards({ items, kind, origin }: { items: DestinationRelation[]; kind: "destination" | "experience"; origin?: string }) {
  if (!items.length) return null;
  return <section className="adest-panel adest-relations" data-kind={kind}>
    <Heading>{kind === "experience" ? "Experiențe în zonă" : "Destinații de explorat"}</Heading>
    <div className="adest-card-grid" data-count={Math.min(3, items.length)}>
      {items.map(item => <Link key={item.id} className="adest-mini-card" href={webHref(detailHref(kind, item.slug), origin)}>
        {item.hero && <span className="adest-mini-photo">{mediaPhoto(item.hero, origin)}</span>}
        <span className="adest-mini-copy">
          {!item.hero && (kind === "experience" ? <Footprints aria-hidden="true"/> : <MapPin aria-hidden="true"/>)}
          <span className="adest-relation-text"><strong>{item.title}</strong><span>{item.summary}</span>
            {kind === "experience" && <span className="adest-relation-cta">Vezi experiența <ArrowRight aria-hidden="true"/></span>}
          </span>
        </span>
      </Link>)}
    </div>
  </section>;
}

function RelatedArticles({ items, origin }: { items: DestinationArticle[]; origin?: string }) {
  if (!items.length) return null;
  return <section className="adest-panel adest-relations">
    <Heading>Continuă lectura</Heading>
    <div className="adest-card-grid" data-count={Math.min(3, items.length)}>
      {items.map(article => <Link key={article.id} className="adest-mini-card" href={webHref(detailHref("article", article.slug), origin)}>
        {article.hero && <span className="adest-mini-photo"><Photo src={article.hero.href.startsWith("/assets/") ? webHref(article.hero.href, origin) : article.hero.href} alt={article.hero.alt ?? ""} sizes="(max-width: 570px) 92vw, 30vw"/></span>}
        <span className="adest-mini-copy"><span><strong>{article.title}</strong><span>{article.summary}</span></span><ArrowRight aria-hidden="true"/></span>
      </Link>)}
    </div>
  </section>;
}

function PhotoCredits({ media }: { media: Media[] }) {
  const credits = media.filter(photo => photo.credit);
  if (!credits.length) return null;
  return <details className="adest-credits"><summary>Credite foto</summary><ul>
    {credits.map(photo => <li key={photo.id}><span>{photo.credit}</span>
      {photo.sourceUrl && <> · <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">{photo.caption ?? "Sursa fotografiei"}</a></>}
      {photo.licenseUrl && <> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">Licență</a></>}
    </li>)}
  </ul></details>;
}

export function DestinationDetail({ item, mediaOrigin, preview = false, articles = [], subscription, browseContextHref = "/adventure-hub/destinatii" }: {
  item: DestinationRecord; mediaOrigin?: string; preview?: boolean; articles?: DestinationArticle[]; subscription?: ReactNode; browseContextHref?: string;
}) {
  const details = destinationDetails(item);
  const points = destinationPoints(item);
  const gallery = item.media.filter(media => media.role === "gallery");
  const feature = item.media.find(media => media.id === details.featuredMediaId);
  const video = item.media.find(media => details.videoMediaId ? media.id === details.videoMediaId : media.role === "video");
  const { routes = [], experiences = [], collections = [], destinations = [] } = item.destinationLinks ?? {};
  const mapHref = !item.isDemo && (item.position || details.bounds || points.some(point => point.position))
    ? mapEntryHref("destination", item.slug) : undefined;
  const galleryPanel = gallery.length > 0 && <section className="adest-gallery adest-panel" id="galerie">
    <Heading>Galerie foto</Heading>
    <PhotoGallery photos={gallery.map(media => ({
      src: destinationMedia(media, mediaOrigin), alt: media.alt ?? "", caption: [media.caption, media.credit].filter(Boolean).join(" · "),
    }))}/>
  </section>;
  const legacyBlocks = item.blocks.filter(block => ["practical", "safety", "equipment", "faq"].includes(block.type));

  return <main className="adest" id="continut" data-preview={preview || undefined}>
    <DestinationHero item={item} routes={routes.length > 0} mapHref={mapHref} mediaOrigin={mediaOrigin} browseContextHref={browseContextHref}/>
    <div className="adest-shell adest-wrap">
      <InformationStrip details={details}/>
      <div className="adest-row">
        <div className="adest-intro">
          <RegionalStory details={details} blocks={item.blocks}/>
          <FeaturedMedia photo={feature} video={video} gallery={gallery.length > 0} origin={mediaOrigin}/>
        </div>
        <VisitorPreparation rows={details.preparation ?? []}/>
      </div>
      {(routes.length > 0 || points.length > 0) && <div className="adest-row">
        <RouteCards item={item} routes={routes} mediaOrigin={mediaOrigin}/>
        <LocalDiscovery item={item} points={points} mediaOrigin={mediaOrigin} mapHref={mapHref}/>
      </div>}
      {(collections.length > 0 || galleryPanel || details.highlights?.length || experiences.length || destinations.length) ? <div className="adest-row">
        {(collections.length > 0 || galleryPanel || experiences.length) ? <div className="adest-stack">
          <SeasonCards items={collections} origin={mediaOrigin}/>
          {galleryPanel}
          <RelationCards items={experiences} kind="experience" origin={mediaOrigin}/>
        </div> : null}
        {(details.highlights?.length || destinations.length) ? <div className="adest-stack">
          {!!details.highlights?.length && <RegionalHighlights items={details.highlights} media={item.media} origin={mediaOrigin}/>}
          <RelationCards items={destinations} kind="destination" origin={mediaOrigin}/>
        </div> : null}
      </div> : null}
      <RelatedArticles items={articles.length ? articles : item.guides ?? []} origin={mediaOrigin}/>
      {!!legacyBlocks.length && !details.preparation?.length && <section className="adest-panel adest-practical">
        <Heading>Informații practice</Heading>
        {legacyBlocks.map((block, index) => <div key={index}>{block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p></div>)}
      </section>}
      {subscription}
      <PhotoCredits media={[...new Map([
        ...item.media, ...[...destinations, ...experiences, ...collections].flatMap(related => related.hero ? [related.hero] : []),
      ].map(photo => [photo.id, photo])).values()]}/>
    </div>
  </main>;
}
