import {websiteListing} from "../../lib/website-api";
import Image from "next/image";
import Link from "next/link";
import { Cog, House, Mountain, Shield, Award } from "lucide-react";
import { Fragment } from "react";
import { universes, type UniverseId } from "../../lib/adventure";
import { BrandAbout } from "./brand-about";
import { TechnologyExplorer } from "./technology-explorer";
import { OemFinder } from "./oem-finder";
import { kitHref } from "../../lib/kit/config";

import { OwnershipCenter } from "./ownership-center";
import { vehicleBrandPath, vehicleLink, vehiclesPath } from "../../lib/vehicles/config";
import { vehicleRepository } from "../../lib/vehicles/data";
import { manufacturerContent, manufacturerTab, manufacturerTabs, manufacturerUniverseImages, type ManufacturerTab } from "../../lib/vehicles/manufacturers";
import { mainVariant, parseVehicleQuery, serializeVehicleQuery, type VehicleQuery, type VehicleSearchParams } from "../../lib/vehicles/query";
import type { VehicleBrand, VehicleEntry } from "../../lib/vehicles/types";
import { ArrowLink, Photo } from "../visuals";
import { ManufacturerDocuments } from "./manufacturer-library";
import { ManufacturerNavigation } from "./manufacturer-navigation";
import { ManufacturerUniverseSelector } from "./manufacturer-universe-selector";
import { VehicleCatalogue, type ApiShowroom } from "./showroom";
import { ShowroomClosing } from "./showroom-closing";
import "./manufacturer.css";
import "./brand-experience.css";

const highlightIcons={heritage:Award,range:Mountain,equipment:Shield,technology:Cog};

function switchCatalogueUniverse(query: VehicleQuery, universe: UniverseId, entries: readonly VehicleEntry[], brand: VehicleBrand) {
  const requested = serializeVehicleQuery({
    ...query,
    universe,
    page: 1,
    search: "",
    min: undefined,
    max: undefined,
    types: query.types.filter(type => entries.some(({ definition }) => definition.typeId === type)),
    segments: query.segments.filter(segment => entries.some(({ definition }) => definition.segment === segment)),
    statuses: query.statuses.filter(status => entries.some(({ listing }) => mainVariant(listing).availability === status)),
    locations: query.locations.filter(location => entries.some(({ listing }) => mainVariant(listing).locationIds.includes(location))),
  });
  return parseVehicleQuery(Object.fromEntries(requested), brand);
}

/** Render the selected tab using the same catalogue as the route metadata. */
export async function ManufacturerPage({brand,params,query,listing}:{
  brand: VehicleBrand;
  params: VehicleSearchParams;
  query: VehicleQuery;
  listing?: ApiShowroom;
}){
  const active=manufacturerTab(params.tab);
  const path=vehicleBrandPath(brand.slug);
  const catalogue = vehicleRepository.all();
  const brandEntries = catalogue.filter(item => item.brand.id === brand.id);
  const source = typeof params.sursa === "string" ? params.sursa : undefined;
  const content=manufacturerContent[brand.id];
  const featured=vehicleRepository.featured().find(item=>item.brand.id===brand.id&&item.definition.universe===query.universe);
  const displayUniverse=universes.find(item=>item.slug===query.universe)?.name;
  const hero=content?.hero??(query.universe==="velo"?"hero/velo-hero.webp":manufacturerUniverseImages[query.universe]);
  const heritageImage=content?.heritageImage??featured?.definition.image;
  const introduction=brand.relationship==="demonstration" ? "" : brand.description;
  const heritage=brand.extendedDescription || introduction;
  const highlights=content?.highlights??[{icon:"range",label:displayUniverse??"Vehicule"},{icon:"equipment",label:"Modele și variante"}] as const;
  const catalogueSearch=serializeVehicleQuery(query);
  const savedCatalogue = (search: URLSearchParams, selection: VehicleQuery) =>
    search.size > 2 || selection.currency !== parseVehicleQuery({ univers: selection.universe }, brand).currency
      ? search.toString()
      : undefined;

  const tabLink = (id: ManufacturerTab, selection = query) => {
    const search = selection === query ? new URLSearchParams(catalogueSearch) : serializeVehicleQuery(selection);
    if (id === "modele") {
      if (source) search.set("sursa", source);
      return path + "?" + search;
    }
    return vehicleLink({
      univers: selection.universe,
      tab: id,
      catalog: savedCatalogue(search, selection),
      sursa: source,
    }, path);
  };
  const currentSearch = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value].flat()) {
      if (item !== undefined) currentSearch.append(key, item);
    }
  }
  // Match the visible catalogue across pages, including filtered totals of zero.
  const modelCount = listing?.total ?? listing?.manufacturerCounts?.[query.universe];
  const modelLabel = modelCount === undefined ? "Modele" : `Modele (${modelCount})`;
  const universeOptions = universes.flatMap(({ slug }) => {
    const models = brandEntries.filter(item => item.definition.universe === slug);
    const count=listing?.manufacturerCounts?.[slug] ?? (slug === query.universe ? modelCount : undefined);
    if (!count) return [];
    const representative = models.find(({ definition }) => catalogue.every(item =>
      item.definition.image !== definition.image || item.brand.id === brand.id));
    const href = slug === query.universe
      ? path + (currentSearch.size ? "?" + currentSearch : "")
      : tabLink(active, switchCatalogueUniverse(query, slug, models, brand));
    return [{ universe: slug, count, href, representative }];
  });
  const links=manufacturerTabs.map(([id,label])=>({id,href:tabLink(id),label:id==="modele"?modelLabel:id==="despre"?"Despre "+brand.name:label}));
  const equipment=kitHref({univers:query.universe,marca:brand.slug,sursa:"manufacturer"});
  // Only published, manufacturer-wide catalogue links belong here. They never imply fitment.
  const resources=active==="accesorii"&&listing?.oem
    ? await websiteListing<ApiShowroom>(path,{univers:query.universe,tab:"documente"}) : undefined;
  const catalogues=resources?.documents?.items.filter(d=>d.type==="oem_catalogue"&&d.external&&
    d.scopes.some(scope=>!scope.model&&!scope.variant&&!scope.year&&!scope.generation))
    .map(({external,title})=>({external,title}));
  const sample=listing?.items.find(({definition:d})=>d.image?.startsWith("showroom/")&&d.image!==brand.logo);
  const resourcePhoto={photo:sample?.definition.image??brand.logo,alt:[brand.name,sample?.definition.model].filter(Boolean).join(" ")};
  const experience={brand,universe:query.universe,content:listing?.experience,
    models:vehicleLink({univers:query.universe},path),illustration:manufacturerUniverseImages[query.universe]};

  return <main id="continut" className="vehicle-page manufacturer-page">
    <section className="manufacturer-hero" aria-labelledby="manufacturer-title">
      <Photo file={hero} alt={content?.heroAlt??("Fotografie ilustrativă pentru universul "+displayUniverse)} sizes="(max-width: 670px) 1245px, (max-width: 1020px) 900px, 100vw" preload />
      <div className="vehicle-wrap manufacturer-hero-inner">
      <nav className="vehicle-breadcrumb manufacturer-crumbs" aria-label="Navigație contextuală">
        <Link href="/" aria-label="Acasă"><House aria-hidden="true" /></Link>
        <Link href={vehicleLink({univers:query.universe},vehiclesPath+"/marci")}>Mărci</Link>
        <span aria-current="page">{brand.name}</span>
      </nav>
        <div className="manufacturer-intro">
          {brand.logo?<Image className="manufacturer-logo" data-managed={brand.logo.startsWith("showroom/")||undefined} unoptimized={brand.logo.startsWith("showroom/")} src={"/assets/"+brand.logo} alt={brand.name} width={281} height={60} preload />:
            <div className="manufacturer-wordmark" aria-hidden="true">{brand.name}</div>}
          <div className="manufacturer-heading">
            <h1 id="manufacturer-title" aria-label={content?.headline?brand.name+" · "+content.headline.join(" "):undefined}>
              {(content?.headline??["Descoperă gama",brand.name]).map((line,index)=><Fragment key={line}>{index>0&&<br />}{line}</Fragment>)}
            </h1>
            <span className="vehicle-brush" aria-hidden="true" />
          </div>

        </div>
        <ul className="manufacturer-highlights">{highlights.map(({icon,label})=>{
          const Icon=highlightIcons[icon];
          return <li key={label}><Icon aria-hidden="true" /><span>{label}</span></li>;
        })}</ul>
      </div>
    </section>
    <div className="vehicle-wrap manufacturer-main">
      <ManufacturerUniverseSelector brand={brand.name} brandId={brand.id} active={query.universe} options={universeOptions} />
      <ManufacturerNavigation brand={brand} active={active} links={links} source={source} />

      <div className="manufacturer-tab-content" id="manufacturer-informations" key={active}>
        {active==="modele"&&<VehicleCatalogue query={query} brand={brand} supplied={listing} />}
        {active==="despre"&&<BrandAbout {...experience} ranges={listing?.ranges??[]} equipment={equipment} articles={content?.editorialSlugs}/>}
        {active==="tehnologii"&&<TechnologyExplorer {...experience}/>}
        {active==="accesorii"&&<OemFinder resourcePhoto={resourcePhoto} catalogues={catalogues} {...experience} data={listing?.oem}/>}
        {active==="documente"&&<ManufacturerDocuments resourcePhoto={resourcePhoto} {...experience} data={listing?.documents}/>}
        {active==="service"&&<OwnershipCenter {...experience} data={listing?.documents}/>}
      </div>
      {active==="modele"&&heritage&&<section className="manufacturer-heritage vehicle-panel" aria-labelledby="manufacturer-heritage-title">
        {heritageImage&&<div className="manufacturer-heritage-image"><Photo file={heritageImage} sizes="(max-width: 660px) 96vw, 34vw" /></div>}
        <div><h2 id="manufacturer-heritage-title" className="vehicle-title">Despre {brand.name}</h2><p>{heritage}</p></div>
        <ArrowLink href={tabLink("despre")+"#manufacturer-informations"} className="button button-outline">Descoperă povestea {brand.name}</ArrowLink>
      </section>}
    </div>
    <ShowroomClosing universe={query.universe} brandSlug={brand.slug} showBenefits={false} context={active==="accesorii"||active==="service"?{brand,universe:query.universe,tab:active,models:listing?.oem?.models??listing?.documents?.models??[]}:undefined}/>
  </main>;
}
