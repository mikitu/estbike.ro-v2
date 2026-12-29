import { loadExperience } from "../../lib/adventure-experience-preview";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin } from "lucide-react";
import { adventureRead, detailHref, mediaHref, routeSourceLinks } from "../../lib/adventure-hub";
import { destinationDiscoveryHref, destinationMapHref, destinationMapState } from "../../lib/destination-discovery";
import { loadDestination, previewDestinationCards } from "../../lib/adventure-destination-preview";
import { destinationDetails, type DestinationRecord } from "../../lib/adventure-destination";
import { exploreMap, exploreDestinations, contextualMarkers } from "../../lib/adventure-map";
import { mapKinds, type MapContext, type MapEntry, type MapKind } from "../../lib/adventure-map-types";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { articlePath } from "../../lib/editorial/links";
import { loadArticle } from "../../lib/editorial/api";
import { CollectionMap, collectionRows } from "../../components/adventure/collection";
import { ElevationProfile, estimate, kilometers, officialRouteGpx } from "../../components/adventure/route-detail";
import { DestinationMapFilters } from "../../components/adventure/destination-index-controls";
import { MapFilters } from "../../components/adventure/map-filters";
import { MapExplorerHero, MapExplorerRoutes, MapExplorerSearch } from "../../components/adventure/map-explorer";
import { MapWorkspace } from "../../components/adventure/map-workspace";
import { experiencePlanning } from "../../components/adventure/experience-planning";
import { getVeloPlanningLine, getVeloPlanningRelief } from "../../components/adventure/velo-planning-lines";
import "../../components/adventure/map-workspace.css";

export const metadata = { title: "Adventure Map" };
const routeTypes: Record<string,string> = { loop:"Circuit", point_to_point:"Punct la punct", out_and_back:"Dus–întors" };

function slug(value: string | string[] | undefined) {
  return typeof value === "string" && value.length <= 100 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : undefined;
}
function queryText(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim().slice(0, 200) || undefined : undefined;
}

export default async function AdventureMapEntry({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  if (query.pagina !== undefined) {
    const current = new URLSearchParams();
    for (const [name, value] of Object.entries(query)) {
      if (name === "pagina" || value === undefined) continue;
      for (const entry of Array.isArray(value) ? value : [value]) current.append(name, entry);
    }
    redirect("/adventure-map" + (current.size ? "?" + current : ""));
  }
  const articleSlug=slug(query.articol);
  if(articleSlug){
    const {article}=await loadArticle(articleSlug);
    const map=article?.document.blocks.find(b=>b.type==="collection-map");
    if(article && map?.type==="collection-map"){
      const rows=collectionRows(article);
      return <main id="continut" className="shell" style={{paddingBlock:"3vw"}}>
        <Link className="arrow-link" href={articlePath(article.slug)}>Înapoi la articol</Link>
        <h1 className="site-page-title">{article.title}</h1>
        <section className="collection-view">
          <CollectionMap rows={rows} tracks={map.content.tracks} relief={map.content.relief?"/assets/adventure/maps/romania-relief.webp":undefined} details/>
          <ol>{rows.map(row=><li key={row.id}><Link href={row.href}>{row.title}</Link></li>)}</ol>
        </section>
      </main>;
    }
  }

  const route = slug(query.traseu);
  const destination = slug(query.destinatie);
  const experience = slug(query.experienta);
  const key = destination ?? route ?? experience;
  const kind = destination ? "destination" : route ? "route" : "experience";
  const requested = destination ? await loadDestination(destination)
    : kind==="experience"&&key ? await loadExperience(key) : key ? await adventureRead(client => client.detail(kind, key)) : undefined;
  const record = requested?.data?.isDemo ? undefined : requested?.data;
  const requestedUniverse = editorialQuery(query).universe;
  const universe = requestedUniverse && record?.universes.includes(requestedUniverse)
    ? requestedUniverse : record?.universes[0] ?? requestedUniverse;
  const recordDiscipline = record?.disciplines.find(entry => entry.universe === universe)?.discipline;
  const discipline = record ? recordDiscipline : queryText(query.discipline);
  const filterKind = typeof query.tip === "string" && Object.hasOwn(mapKinds, query.tip) ? query.tip as MapKind : undefined;
  const electric = query.electric === "true" && universe === "velo" ? "true" : undefined;
  const destinationFilter = !key && filterKind === "destination" ? destinationMapState(query) : undefined;
  const results = destinationFilter ? await exploreDestinations({
    universe:destinationFilter.universe, q:destinationFilter.q, region:destinationFilter.region, activity:destinationFilter.activity,
    season:destinationFilter.season, sort:destinationFilter.sort,
  }) : undefined;
  const mapResults = results?.data;
  const mapQuery = filterKind === "event" ? undefined : queryText(query.q);
  const showcase = !key && !universe && !filterKind && !mapQuery;
  const [overview, suggestions] = await Promise.all([
    !key && !destinationFilter ? exploreMap({ universe, kind:filterKind, discipline, electric, q:mapQuery }) : undefined,
    showcase ? adventureRead(client => client.discovery({ universe:"velo", kind:"route", limit:4, offset:0 })) : undefined,
  ]);
  const destinationMarkers = destinationFilter ? (await previewDestinationCards(mapResults?.items ?? [])).flatMap(item => item.position ? [{
    id:item.id, title:item.title, position:item.position, kind:"destination" as const, slug:item.slug, description:item.summary,
    href:destinationDiscoveryHref(item.slug, { ...destinationFilter, page:1 }), hrefLabel:"Vezi destinația",
    image:item.hero ? mediaHref(item.hero) : undefined, credit:item.hero?.credit ?? undefined,
    creditHref:item.hero?.sourceUrl ?? undefined, licenseHref:item.hero?.licenseUrl ?? undefined,
  }] : []) : [];
  const recommendedRoutes = suggestions?.data?.items.filter(item => !item.isDemo) ?? [];
  const recommendedMarkers: MapEntry[] = recommendedRoutes.flatMap(item => item.position ? [{
    id: item.id, slug: item.slug, title: item.title, kind: item.kind, universe: "velo", position: item.position,
    description: item.summary, href: detailHref(item.kind, item.slug), image: item.hero ? mediaHref(item.hero) : undefined,
    credit: item.hero?.credit ?? undefined,
  }] : []);
  const overviewMarkers = overview?.markers ?? destinationMarkers;
  const indexedMarkers = new Map(overviewMarkers.map(marker => [marker.id, marker]));
  for (const marker of recommendedMarkers) indexedMarkers.delete(marker.id);
  const points: MapEntry[] = record ? contextualMarkers(record) : [...recommendedMarkers, ...indexedMarkers.values()];
  const showcaseMarker = showcase ? recommendedMarkers[0]?.id : undefined;
  // The public API only supplies an approved eligible version.
  const geometry = record?.kind === "route" && !record.editorialConcept ? record.geometry : null;
  const destinationRecord = record?.kind === "destination" ? record as DestinationRecord : undefined;
  const destinationRoutes = destinationRecord?.destinationLinks?.routes.filter(route => !route.editorialConcept && !route.isDemo);
  const day = Number(queryText(query.zi));
  const itinerary = record?.details.itinerary;
  const stages = Array.isArray(itinerary) && Number.isInteger(day) ? itinerary[day-1]?.stages : undefined;
  const dayRoutes = Array.isArray(stages) ? new Set(stages.map(stage=>stage.routeId)) : undefined;
  const experienceRoutes = record?.kind === "experience" ? (await Promise.all(record.related
    .filter(link => link.kind==="route").map(link=>adventureRead(client=>client.detail("route",link.slug)))))
    .flatMap(({data})=>data && !data.isDemo && !data.editorialConcept && record.linkedRouteIds?.includes(data.id)
      && (!dayRoutes || dayRoutes.has(data.id)) ? [data] : []) : undefined;
  for (const route of experienceRoutes??[]) {
    const first = route.geometry?.coordinates[0]?.[0];
    if(first) points.push({id:route.id,kind:"route",title:route.title,position:{longitude:first[0],latitude:first[1]},href:detailHref("route",route.slug)});
  }
  const lines = geometry?.coordinates ?? experienceRoutes?.flatMap(route=>route.geometry?.coordinates??[]) ?? destinationRoutes?.flatMap(route => route.geometry?.coordinates ?? []) ?? overview?.lines ?? [];
  const candidate = record?.kind === "route" && record.editorialConcept && record.universes.includes("velo")
    ? getVeloPlanningLine(record.slug) : undefined;
  const experiencePlan = record && !lines.length ? experiencePlanning(record, day) : undefined;
  const visiblePoints = experiencePlan?.pointsOnly ? points.filter(point => point.pointIndex) : points;
  const planning = candidate && record ? {
    coordinates: candidate.coordinates, segments: candidate.segments, relief: getVeloPlanningRelief(record.slug),
  } : experiencePlan;
  const profile = geometry && record ? record.elevationProfile : null;
  const linked = record?.linkedDestinations?.find(place => place.position);
  const regionValue = record?.details.region;
  const region = linked?.region ?? (typeof regionValue === "string" ? regionValue : undefined);
  const stage = queryText(query.reper);
  const selectedPoint = stage ? visiblePoints.find(point => point.id === stage || point.pointSlug === stage
    || (/^[1-9]\d{0,2}$/.test(stage) && point.pointIndex === Number(stage))) : undefined;
  const explorerSelection = !key ? queryText(query.selectie) : undefined;
  const initial = selectedPoint?.id ?? destinationRecord?.id
    ?? (explorerSelection ? points.find(point => point.slug && `${point.kind}:${point.slug}` === explorerSelection)?.id : undefined);
  const context: MapContext | undefined = record ? {
    title: record.title, summary: experiencePlan?.note ?? record.summary, href: detailHref(record.kind, record.slug), kind,
    region: region ?? undefined, discipline: recordDiscipline,
    image: record.hero ? { src:mediaHref(record.hero), alt:record.hero.alt ?? "" } : undefined,
    metrics: [], gpx:undefined,
    opportunities: experienceRoutes?.length ? experienceRoutes.map(route=>({title:route.title,href:detailHref("route",route.slug),kind:"route" as const})) : destinationRecord ? [
      ...(destinationRecord.destinationLinks?.routes ?? []).map(route => ({ title: route.title, href: detailHref("route", route.slug), kind: "route" as const })),
      ...(destinationRecord.destinationLinks?.experiences ?? []).map(experience => ({ title: experience.title, href: detailHref("experience", experience.slug), kind: "experience" as const })),
    ] : undefined,
  } : undefined;
  if (record?.kind === "route" && context) {
    const details = record.details;
    const actual = typeof details.distanceMeters === "number";
    const calculatedDistance = candidate?.distanceMeters && !details.type
      ? "≈ " + kilometers(Math.round(candidate.distanceMeters / 100) * 100) : undefined;
    const distance = actual ? kilometers(details.distanceMeters as number)
      : calculatedDistance ?? estimate(details.planningDistanceMeters, kilometers);
    if (distance) context.metrics.push({label:actual ? "Distanță" : "Distanță orientativă", value:distance});
    if (typeof details.difficulty === "string") context.metrics.push({label:"Dificultate", value:details.difficulty, accent:true});
    const typeKey = typeof details.type === "string" ? details.type : candidate?.mapKind;
    const type = typeKey ? routeTypes[typeKey] : undefined;
    if (type) context.metrics.push({label:"Tip", value:type});
    const official = officialRouteGpx(routeSourceLinks(record.blocks));
    if (official && !candidate) context.gpx = {href:official.href, external:true};
    else if (geometry && record.gpxMediaId) context.gpx = {href:mediaHref({id:record.gpxMediaId, reference:null})};
  }
  const filters = destinationFilter ? <DestinationMapFilters key={`filters:${destinationMapHref(destinationFilter)}`} state={destinationFilter}
    facets={mapResults?.facets ?? { regions:[], activities:[], seasons:[] }}/>
    : <MapFilters key={`${universe}:${filterKind}:${discipline}:${electric}:${mapQuery}`}
      universe={universe} discipline={discipline} kind={filterKind} electric={electric} inContext={!!key} query={mapQuery}/>;
  return <main className={`am-shell${key ? "" : " am-shell-explorer"}`} id="continut">
    {key ? <>
      <nav className="am-crumbs" aria-label="Navigare"><Link href="/adventure-hub">Adventure Hub</Link><span aria-hidden="true">›</span><span aria-current="page">Adventure Map</span></nav>
      <div className="am-heading">
        <h1 className="site-page-title">Adventure Map</h1>
        {context && <p><MapPin aria-hidden="true"/>{(context.region ?? context.title).replace(/,\s*/, " · ")}</p>}
      </div>
      {filters}
    </> : <MapExplorerHero/>}
    <MapWorkspace key={record ? `${record.id}:${initial ?? ""}` : destinationFilter ? destinationMapHref(destinationFilter) : `${universe}:${filterKind}:${discipline}:${electric}:${mapQuery}`}
      context={context} markers={visiblePoints} lines={lines} planning={planning} showcase={showcase} showcaseMarker={showcaseMarker}
      filters={key ? undefined : filters}
      search={!key && !destinationFilter && filterKind !== "event" ? <MapExplorerSearch query={mapQuery}
        filters={{ univers:universe, tip:filterKind, discipline, electric }}/> : undefined}
      suggestions={!key && recommendedRoutes.length ? <MapExplorerRoutes items={recommendedRoutes}/> : undefined}
      bounds={destinationRecord ? destinationDetails(destinationRecord).bounds : undefined}
      profile={profile ? <ElevationProfile lines={profile}/> : undefined} initial={initial} contextual={!!key} kind={filterKind}
      emptyMessage={key ? requested?.unavailable ? "Fișa este temporar indisponibilă." : "Nu există repere publice pentru această selecție." : overview?.unavailable || results?.unavailable ? "Reperele sunt temporar indisponibile." : "Nu am găsit repere pentru filtrele selectate."}/>
  </main>;
}
