import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin } from "lucide-react";
import { adventureRead, detailHref, mediaHref, routeSourceLinks } from "../../lib/adventure-hub";
import { destinationDiscoveryHref, destinationMapHref, destinationMapState } from "../../lib/destination-discovery";
import { loadDestination, previewDestinationCards } from "../../lib/adventure-destination-preview";
import { destinationDetails, type DestinationRecord } from "../../lib/adventure-destination";
import { exploreMap, contextualMarkers } from "../../lib/adventure-map";
import { mapKinds, type MapContext, type MapEntry, type MapKind } from "../../lib/adventure-map-types";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { articlePath } from "../../lib/editorial/links";
import { loadArticle } from "../../lib/editorial/api";
import { CollectionMap, collectionRows } from "../../components/adventure/collection";
import { ElevationProfile, estimate, kilometers, officialRouteGpx } from "../../components/adventure/route-detail";
import { DestinationMapFilters } from "../../components/adventure/destination-index-controls";
import { WebPagination } from "../../components/pagination";
import { MapFilters } from "../../components/adventure/map-filters";
import { MapWorkspace } from "../../components/adventure/map-workspace";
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
          <CollectionMap rows={rows} tracks={map.content.tracks} relief={map.content.relief?"/assets/editorial/relief-ro.webp":undefined} details/>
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
    : key ? await adventureRead(client => client.detail(kind, key)) : undefined;
  const record = requested?.data?.isDemo ? undefined : requested?.data;
  const requestedUniverse = editorialQuery(query).universe;
  const universe = requestedUniverse && record?.universes.includes(requestedUniverse)
    ? requestedUniverse : record?.universes[0] ?? requestedUniverse;
  const recordDiscipline = record?.disciplines.find(entry => entry.universe === universe)?.discipline;
  const discipline = record ? recordDiscipline : queryText(query.discipline);
  const filterKind = typeof query.tip === "string" && Object.hasOwn(mapKinds, query.tip) ? query.tip as MapKind : undefined;
  const page = Math.max(1, Math.min(10000, Number.parseInt(queryText(query.pagina) ?? "",10) || 1));
  const electric = query.electric === "true" && universe === "velo" ? "true" : undefined;
  const destinationFilter = !key && filterKind === "destination" ? destinationMapState(query) : undefined;
  const results = destinationFilter ? await adventureRead(client => client.destinations({
    universe:destinationFilter.universe, q:destinationFilter.q, region:destinationFilter.region, activity:destinationFilter.activity,
    season:destinationFilter.season, sort:destinationFilter.sort, page:destinationFilter.page, pageSize:48,
  })) : undefined;
  const mapResults = results?.data;
  if (destinationFilter && mapResults && mapResults.pagination.page !== destinationFilter.page) {
    redirect(destinationMapHref(destinationFilter, mapResults.pagination.page));
  }
  const overview = !key && !destinationFilter ? await exploreMap({ universe, kind:filterKind, discipline, page, electric }) : undefined;
  const destinationMarkers = destinationFilter ? (await previewDestinationCards(mapResults?.items ?? [])).flatMap(item => item.position ? [{
    id:item.id, title:item.title, position:item.position, kind:"destination" as const, description:item.summary,
    href:destinationDiscoveryHref(item.slug, { ...destinationFilter, page:1 }), hrefLabel:"Vezi destinația",
    image:item.hero ? mediaHref(item.hero) : undefined, credit:item.hero?.credit ?? undefined,
    creditHref:item.hero?.sourceUrl ?? undefined, licenseHref:item.hero?.licenseUrl ?? undefined,
  }] : []) : [];
  const points: MapEntry[] = record ? contextualMarkers(record) : overview?.markers ?? destinationMarkers;
  // The public API only supplies an approved eligible version.
  const geometry = record?.kind === "route" && !record.editorialConcept ? record.geometry : null;
  const destinationRecord = record?.kind === "destination" ? record as DestinationRecord : undefined;
  const destinationRoutes = destinationRecord?.destinationLinks?.routes.filter(route => !route.editorialConcept && !route.isDemo);
  const lines = geometry?.coordinates ?? destinationRoutes?.flatMap(route => route.geometry?.coordinates ?? []) ?? overview?.lines ?? [];
  const candidate = record?.kind === "route" && record.editorialConcept && record.universes.includes("velo")
    ? getVeloPlanningLine(record.slug) : undefined;
  const planning = candidate && record ? {
    coordinates: candidate.coordinates, segments: candidate.segments, relief: getVeloPlanningRelief(record.slug),
  } : undefined;
  const profile = geometry && record ? record.elevationProfile : null;
  const linked = record?.linkedDestinations?.find(place => place.position);
  const regionValue = record?.details.region;
  const region = linked?.region ?? (typeof regionValue === "string" ? regionValue : undefined);
  const stage = queryText(query.reper);
  const selectedPoint = stage && points.find(point => point.pointSlug === stage
    || (/^[1-9]\d{0,2}$/.test(stage) && point.pointIndex === Number(stage)));
  const initial = (selectedPoint ? selectedPoint.id : undefined) ?? destinationRecord?.id;
  const context: MapContext | undefined = record ? {
    title: record.title, summary: record.summary, href: detailHref(record.kind, record.slug), kind,
    region: region ?? undefined, discipline: recordDiscipline,
    image: record.hero ? { src:mediaHref(record.hero), alt:record.hero.alt ?? "" } : undefined,
    metrics: [], gpx:undefined,
    opportunities: destinationRecord ? [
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
  return <main className="am-shell" id="continut">
    <nav className="am-crumbs" aria-label="Navigare"><Link href="/adventure-hub">Adventure Hub</Link><span aria-hidden="true">›</span><span aria-current="page">Adventure Map</span></nav>
    <div className="am-heading">
      <h1 className="site-page-title">Adventure Map</h1>
      {context && <p><MapPin aria-hidden="true"/>{(context.region ?? context.title).replace(/,\s*/, " · ")}</p>}
    </div>
    {destinationFilter ? <DestinationMapFilters key={`filters:${destinationMapHref(destinationFilter)}`} state={destinationFilter}
      facets={mapResults?.facets ?? { regions:[], activities:[], seasons:[] }}/>
      : <MapFilters universe={universe} discipline={discipline} kind={filterKind} electric={electric} inContext={!!record}/>}
    <MapWorkspace key={record ? `${record.id}:${initial ?? ""}` : destinationFilter ? destinationMapHref(destinationFilter, destinationFilter.page) : `${universe}:${filterKind}:${discipline}:${page}`}
      context={context} markers={points} lines={lines} planning={planning}
      bounds={destinationRecord ? destinationDetails(destinationRecord).bounds : undefined}
      profile={profile ? <ElevationProfile lines={profile}/> : undefined} initial={initial} contextual={!!key}
      emptyMessage={key ? requested?.unavailable ? "Fișa este temporar indisponibilă." : "Nu există repere publice pentru această selecție." : overview?.unavailable || results?.unavailable ? "Reperele sunt temporar indisponibile." : "Nu am găsit repere pentru filtrele selectate."}/>
    {destinationFilter && mapResults ? <WebPagination label="Paginare hartă" page={mapResults.pagination.page}
      pageSize={mapResults.pagination.pageSize} total={mapResults.pagination.totalRecords}
      href={number => destinationMapHref(destinationFilter, number)}/>
      : !key && overview && <WebPagination label="Paginare hartă" page={page} pageSize={48} hasMore={overview.more} href={pageLink}/>}
  </main>;

  function pageLink(number:number) {
    const next = new URLSearchParams();
    for (const name of ["univers","tip","discipline","electric"]) {
      const value = queryText(query[name]);
      if (value) next.set(name,value);
    }
    next.set("pagina", String(number));
    return "/adventure-map?" + next.toString();
  }
}
