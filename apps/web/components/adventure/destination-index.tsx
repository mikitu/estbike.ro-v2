import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Compass } from "lucide-react";
import { adventureRead, adventureUniverseNames } from "../../lib/adventure-hub";
import { previewDestinationCards } from "../../lib/adventure-destination-preview";
import {
  destinationDiscoveryHref, destinationIndexHref, destinationMapHref, destinationPageSize, destinationState,
} from "../../lib/destination-discovery";
import { universes } from "../../lib/adventure";
import { WebPagination } from "../pagination";
import { Photo } from "../visuals";
import { DestinationCard, destinationUniverseIcons } from "./destination-card";
import { DestinationIndexFilters, DestinationIndexToolbar } from "./destination-index-controls";
import "./destination-index.css";

type Props = { raw: Record<string, string | string[] | undefined> };
const emptyFacets = { regions: [], activities: [], seasons: [] };

export async function DestinationIndex({ raw }: Props) {
  const state = destinationState(raw);
  if (raw.view === "map") redirect(destinationMapHref(state, state.page));
  const { view, ...filters } = state;
  const response = await adventureRead(client => client.destinations({ ...filters, pageSize: destinationPageSize }));
  const data = response.data;
  if (data && data.pagination.page !== state.page) redirect(destinationIndexHref({ ...state, page: data.pagination.page }));
  const destinations = await previewDestinationCards(data?.items ?? []);
  const total = data?.pagination.totalRecords;
  const creditRows = destinations.flatMap(item => item.hero?.credit ? [{ title:item.title, photo:item.hero }] : []);
  const matches = total === undefined ? "Destinații" : total === 1 ? "1 destinație găsită"
    : `${total.toLocaleString("ro-RO")} ${total >= 20 ? "de " : ""}destinații găsite`;

  return <main id="continut" className="adidx">
    <header className="adidx-hero">
      <div className="adidx-hero-media"><Photo file="hero/vehicle-discovery-hero.webp" sizes="100vw" preload/></div>
      <div className="adidx-shell adidx-hero-inner">
        <nav className="adidx-crumb" aria-label="Navigare contextuală">
          <Link href="/adventure-hub">Adventure Hub</Link><ChevronRight aria-hidden="true"/><span aria-current="page">Destinații</span>
        </nav>
        <p className="adidx-kicker">Adventure Hub</p>
        <h1 className="site-page-title">Descoperă destinații</h1>
        <p>Locuri spectaculoase, trasee legendare și experiențe autentice<br className="adidx-hero-break"/> în toate universurile EST BIKE.</p>
      </div>
    </header>

    <div className="adidx-shell adidx-main">
      <nav className="adidx-universes" aria-label="Universurile destinațiilor">
        <Link href={destinationIndexHref({ ...state, universe: undefined, page:1, activity: undefined })} scroll={false}
          aria-current={!state.universe ? "page" : undefined}><Compass aria-hidden="true"/>Toate destinațiile</Link>
        {universes.map(({ slug }) => {
          const Icon = destinationUniverseIcons[slug];
          return <Link key={slug} href={destinationIndexHref({ ...state, universe:slug, page:1, activity: undefined })} scroll={false}
            aria-current={state.universe === slug ? "page" : undefined}><Icon aria-hidden="true"/>{adventureUniverseNames[slug]}</Link>;
        })}
      </nav>

      <DestinationIndexFilters state={state} facets={data?.facets ?? emptyFacets}/>
      <div className="adidx-toolbar">
        <p aria-live="polite">{matches}</p>
        <DestinationIndexToolbar state={state}/>
      </div>
      {!!destinations.length ? <div className="adidx-results" data-view={view}>
        {destinations.map(item => <DestinationCard key={item.id} item={item} href={destinationDiscoveryHref(item.slug, state)}/>)}
      </div> : <p className="adidx-empty" role="status">{response.unavailable ? "Destinațiile sunt temporar indisponibile." : "Nu există destinații pentru filtrele selectate."}</p>}
      {data && <div className="adidx-pagination"><WebPagination page={data.pagination.page} pageSize={data.pagination.pageSize}
        total={data.pagination.totalRecords} href={page => destinationIndexHref({ ...state, page })} label="Paginare destinații"/></div>}
      {!!creditRows.length && <details className="adidx-credits"><summary>Credite foto</summary><ul>
        {creditRows.map(({ title, photo }) => <li key={photo.id}>{title} · {photo.credit}
          {photo.sourceUrl && <> · <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">Sursă</a></>}
          {photo.licenseUrl && <> · <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">Licență</a></>}
        </li>)}
      </ul></details>}
    </div>
  </main>;
}
