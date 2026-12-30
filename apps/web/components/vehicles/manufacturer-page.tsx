import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Cog, House, Mountain, Shield, Award } from "lucide-react";
import { Fragment } from "react";
import { universes, type UniverseId } from "../../lib/adventure";
import { articlePath, editorialHref, journalPath } from "../../lib/editorial/links";
import { kitHref } from "../../lib/kit/config";
import { loadArticles } from "../../lib/editorial/api";
import { serviceHref, servicePath } from "../../lib/service/config";
import { vehicleBrandPath, vehicleLink, vehicleModelPath, vehiclesPath } from "../../lib/vehicles/config";
import { vehicleRepository } from "../../lib/vehicles/data";
import { manufacturerContent, manufacturerTab, manufacturerTabs, manufacturerUniverseImages, type ManufacturerTab } from "../../lib/vehicles/manufacturers";
import { mainVariant, parseVehicleQuery, serializeVehicleQuery, type VehicleQuery, type VehicleSearchParams } from "../../lib/vehicles/query";
import type { VehicleBrand, VehicleEntry } from "../../lib/vehicles/types";
import { ArrowLink, Photo } from "../visuals";
import { ManufacturerAccessories, ManufacturerDocuments } from "./manufacturer-library";
import { ManufacturerEnquiry, ManufacturerGarage, ManufacturerNavigation } from "./manufacturer-navigation";
import { ManufacturerUniverseSelector } from "./manufacturer-universe-selector";
import { VehicleCatalogue, type ApiShowroom } from "./showroom";
import { ShowroomClosing } from "./showroom-closing";
import "./manufacturer.css";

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
  const entries = brandEntries.filter(item => item.definition.universe === query.universe);
  const source = typeof params.sursa === "string" ? params.sursa : undefined;
  const content=manufacturerContent[brand.id];
  const featured=vehicleRepository.featured().find(item=>item.brand.id===brand.id&&item.definition.universe===query.universe);
  const preferred=entries.find(item=>item.definition.slug===content?.preferredModel)??featured??entries[0];
  const displayUniverse=universes.find(item=>item.slug===query.universe)?.name;
  const hero=content?.hero??featured?.definition.image??manufacturerUniverseImages[query.universe];
  const heritageImage=content?.heritageImage??featured?.definition.image;
  const introduction=brand.relationship==="demonstration" ? "" : brand.description;
  const heritage=brand.extendedDescription || introduction;
  const highlights=content?.highlights??[{icon:"range",label:displayUniverse??"Vehicule"},{icon:"equipment",label:"Modele și variante"}] as const;
  const slugs = content?.editorialSlugs;
  const findArticles = active === "despre" && slugs?.length
    ? (await loadArticles({ universe: query.universe, limit: 8 }))?.items.filter(article => slugs.includes(article.slug)) ?? []
    : [];
  const catalogueSearch=serializeVehicleQuery(query);
  const savedCatalogue = (search: URLSearchParams, selection: VehicleQuery) =>
    search.size > 2 || selection.currency !== parseVehicleQuery({ univers: selection.universe }, brand).currency
      ? search.toString()
      : undefined;
  const libraryCatalogue = savedCatalogue(catalogueSearch, query);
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
  // The API total spans every page and may legitimately be zero. Never count local demo cards.
  const modelCount = listing?.total;
  const modelLabel = modelCount === undefined ? "Modele" : `Modele (${modelCount})`;
  const universeOptions = universes.flatMap(({ slug }) => {
    const models = brandEntries.filter(item => item.definition.universe === slug);
    if (!brand.universeIds.includes(slug)) return [];
    const representative = models.find(({ definition }) => catalogue.every(item =>
      item.definition.image !== definition.image || item.brand.id === brand.id));
    const href = slug === query.universe
      ? path + (currentSearch.size ? "?" + currentSearch : "")
      : tabLink(active, switchCatalogueUniverse(query, slug, models, brand));
    return [{ universe: slug, count: slug === query.universe ? modelCount : undefined, href, representative }];
  });
  const links=manufacturerTabs.map(([id,label])=>({id,href:tabLink(id),label:id==="modele"?modelLabel:id==="despre"?"Despre "+brand.name:label}));
  const technologies = content?.technologies?.filter(item => !item.universes || item.universes.includes(query.universe));
  const variant=preferred?mainVariant(preferred.listing):undefined;
  const service=preferred?serviceHref("programare",{definitie:preferred.definition.id,varianta:variant?.id,vehicul:preferred.definition.type}):servicePath;
  const equipment=kitHref({univers:query.universe,vehicleDefinitionId:preferred?.definition.id,vehicleVariantId:variant?.id,sursa:"manufacturer"});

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
          {brand.logo?<Image className="manufacturer-logo" src={"/assets/"+brand.logo} alt={brand.name} width={281} height={60} preload />:
            <div className="manufacturer-wordmark" aria-hidden="true">{brand.name}</div>}
          <div className="manufacturer-heading">
            <h1 id="manufacturer-title" aria-label={content?.headline?brand.name+" · "+content.headline.join(" "):undefined}>
              {(content?.headline??["Descoperă gama",brand.name]).map((line,index)=><Fragment key={line}>{index>0&&<br />}{line}</Fragment>)}
            </h1>
            <span className="vehicle-brush" aria-hidden="true" />
          </div>
          {introduction&&<p>{introduction}</p>}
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
      {active==="accesorii"&&<ManufacturerGarage brand={brand} entries={entries} />}
      <div className="manufacturer-tab-content" id="manufacturer-informations" key={active}>
        {active==="modele"&&<VehicleCatalogue query={query} brand={brand} supplied={listing} />}
        {active==="despre"&&<section className="manufacturer-information">
          <h2 className="vehicle-title">Despre {brand.name}</h2>
          {introduction&&<p>{introduction}</p>}
          {heritage&&heritage!==introduction&&<p>{heritage}</p>}
          {brand.country&&<p>Țara de origine: {brand.country}</p>}
          <div className="vehicle-detail-links">
            {brand.officialWebsite&&<a href={brand.officialWebsite} className="vehicle-button outline">Site-ul producătorului <ArrowRight aria-hidden="true" /></a>}
            <Link href={tabLink("modele")} className="vehicle-button outline">Explorează modelele</Link>
            <Link href={equipment} className="vehicle-button outline">Build Your Kit</Link>
            <ManufacturerEnquiry brand={brand} universe={query.universe} topic="gamă" />
          </div>
          <h3>Din Adventure Hub</h3>
          {findArticles.length>0?<ul>{findArticles.map(article=><li key={article.slug}><ArrowLink href={articlePath(article.slug)}>{article.title}</ArrowLink></li>)}</ul>:
            <ArrowLink href={editorialHref(journalPath,{universe:query.universe})}>Vezi ghidurile din acest univers</ArrowLink>}
        </section>}
        {active==="tehnologii"&&<section className="manufacturer-library">
          <h2 className="vehicle-title">Tehnologii {brand.name}</h2>
          {technologies?.length?<ul className="manufacturer-information-grid">{technologies.map(item=><li className="vehicle-panel manufacturer-information" key={item.title}><Cog aria-hidden="true" /><h3>{item.title}</h3><p>{item.description}</p></li>)}</ul>:
            <p className="vehicle-panel manufacturer-empty">Informațiile despre tehnologiile producătorului sunt în pregătire.</p>}
          {preferred&&<ArrowLink href={vehicleModelPath(brand.slug,preferred.definition.slug)}>Vezi fișa {preferred.definition.model}</ArrowLink>}
        </section>}
        {active==="accesorii"&&<ManufacturerAccessories brand={brand} entries={entries} params={params} catalogue={libraryCatalogue} universe={query.universe} preferred={preferred} />}
        {active==="documente"&&<ManufacturerDocuments brand={brand} entries={entries} params={params} catalogue={libraryCatalogue} universe={query.universe} />}
        {active==="service"&&<section className="manufacturer-information">
          <h2 className="vehicle-title">Service &amp; garanție {brand.name}</h2>
          <p>Pentru termenele de garanție, documentele și operațiunile de service, cere informații pentru modelul, anul și versiunea vehiculului.</p>
          <p className="vehicle-note">Statutul de service autorizat și condițiile producătorului se confirmă înainte de programare.</p>
          <div className="vehicle-detail-links"><Link href={service} className="vehicle-button outline">Solicită o programare</Link>
            <Link href={servicePath} className="vehicle-button outline">Service &amp; Workshop</Link>
            <ManufacturerEnquiry brand={brand} universe={query.universe} topic="service" definitionId={preferred?.definition.id} variantId={variant?.id} /></div>
          <ManufacturerGarage brand={brand} entries={entries} />
        </section>}
      </div>
      {active==="modele"&&heritage&&<section className="manufacturer-heritage vehicle-panel" aria-labelledby="manufacturer-heritage-title">
        {heritageImage&&<div className="manufacturer-heritage-image"><Photo file={heritageImage} sizes="(max-width: 660px) 96vw, 34vw" /></div>}
        <div><h2 id="manufacturer-heritage-title" className="vehicle-title">Despre {brand.name}</h2><p>{heritage}</p></div>
        <ArrowLink href={tabLink("despre")+"#manufacturer-informations"} className="button button-outline">Descoperă povestea {brand.name}</ArrowLink>
      </section>}
    </div>
    <ShowroomClosing universe={query.universe} brandSlug={brand.slug} showBenefits={false} />
  </main>;
}
