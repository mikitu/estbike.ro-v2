import { evaluateCompatibility } from "../../lib/shop/compatibility";
import { pickVehicleVariant } from "../../lib/vehicles/detail-data";
import { vehicleRepository } from "../../lib/vehicles/data";
import { BadgeCheck, ChevronLeft, ChevronRight, Headphones, RotateCcw, Search, ShieldCheck, Truck, X } from "lucide-react";
import Link from "next/link";
import { serviceParts, serviceHref } from "../../lib/service/config";
import { universes } from "../../lib/adventure";
import {
  catalogueHref, choiceKeys, orderCatalogue, catalogueFacetValues, readCatalogueQuery, selectCatalogue, type CatalogueParams, type CatalogueQuery,
  type CatalogueRoute, type ChoiceKey,
} from "../../lib/shop/catalogue-query";
import { catalogueHeroImage, catalogueRepository, shopBrands, shopCategories } from "../../lib/shop/repository";
import { availabilityLabels, type ShopProduct } from "../../lib/shop/types";
import { ArrowLink, Photo } from "../visuals";
import { CatalogueFilters, type FacetGroup } from "./catalogue-filters";
import { ProductGrid } from "./catalogue-product-card";
import { CatalogueToolbar } from "./catalogue-toolbar";
import { websiteListing } from "../../lib/website-api";
import "./catalogue.css";

const facetTitles: Record<ChoiceKey, string> = {
  categorie: "Categorie", univers: "Univers", brand: "Brand", disponibilitate: "Disponibilitate",
  marime: "Mărime", culoare: "Culoare", tip: "Tip produs", material: "Material", stil: "Stil de riding",
  compatibilitate: "Compatibilitate demonstrativă",
};

const namedOptions: Partial<Record<ChoiceKey, [string, string][]>> = {
  categorie: shopCategories.map(({ id, name }) => [id, name]),
  univers: universes.map(({ slug, shortName }) => [slug, shortName.toLocaleUpperCase("ro-RO")]),
  brand: shopBrands.map(({ id, name }) => [id, name]),
  disponibilitate: Object.entries(availabilityLabels),
};

const benefits = [
  { icon: Truck, title: "Livrare rapidă", description: "În toată România" },
  { icon: RotateCcw, title: "Retur simplu", description: "Condiții demonstrative" },
  { icon: ShieldCheck, title: "Plată securizată", description: "Plată simulată" },
  { icon: BadgeCheck, title: "Produse originale", description: "Selecție demonstrativă" },
  { icon: Headphones, title: "Suport specializat", description: "Pentru aventura ta" },
] as const;

const universeHeroes = {
  moto: catalogueHeroImage, velo: "hero/velo-hero.webp", "atv-ssv": "hero/atv-ssv-hero.webp",
  snow: "hero/snow-hero.webp", marine: "hero/marine-hero.webp",
} as const;

const heroTitles: Record<CatalogueRoute, string> = {
  "/echipamente": "Echipamente & accesorii",
  "/cautare": "Caută echipamentul",
  "/oferte": "Oferte & reduceri",
  "/service/piese-consumabile": "Piese & Consumabile",
  "/service/outlet": "Outlet piese",
};

const shopBreadcrumbs: Record<CatalogueRoute, string> = {
  "/echipamente": "Echipamente", "/cautare": "Căutare", "/oferte": "Oferte",
  "/service/piese-consumabile": "Piese & Consumabile", "/service/outlet": "Outlet piese",
};

function ShoppingBenefits() {
  return (
    <ul className="catalogue-benefits" aria-label="Beneficii comerciale demonstrative">
      {benefits.map(({ icon: Icon, title, description }) => (
        <li key={title}>
          <Icon aria-hidden="true" />
          <span><strong>{title}</strong><small>{description}</small></span>
        </li>
      ))}
    </ul>
  );
}

function buildFacets(products: readonly ShopProduct[], query: CatalogueQuery) {
  return choiceKeys.map((key): FacetGroup => {
    const counts = new Map<string, number>();
    for (const product of selectCatalogue(products, query, key)) {
      for (const option of new Set(catalogueFacetValues(product, key, query.choices[key]))) {
        counts.set(option, (counts.get(option) ?? 0) + 1);
      }
    }
    const names = new Map(namedOptions[key] ?? []);
    const visible = new Set([...counts.keys(), ...query.choices[key]]);
    if (key === "univers" || key === "disponibilitate") {
      for (const value of names.keys()) visible.add(value);
    }
    const options = [...visible].map((value) => ({ value, name: names.get(value) ?? value, count: counts.get(value) ?? 0 }));
    options.sort((a, b) => {
      if (key === "categorie" || key === "univers" || key === "disponibilitate") {
        const order = [...names.keys()];
        return order.indexOf(a.value) - order.indexOf(b.value);
      }
      return b.count - a.count || a.name.localeCompare(b.name, "ro");
    });
    return { key, title: facetTitles[key], options };
  }).filter(({ options }) => options.length > 0);
}

function CatalogueChips({ query, route, reset, groups }: { query: CatalogueQuery; route: CatalogueRoute; reset: string; groups: FacetGroup[] }) {
  const chips = choiceKeys.flatMap((key) => query.choices[key].map((value) => ({
    name: groups.find((group) => group.key === key)?.options.find((option) => option.value === value)?.name
      ?? namedOptions[key]?.find(([id]) => id === value)?.[1] ?? value,
    id: key + ":" + value,
    next: { ...query, choices: { ...query.choices, [key]: query.choices[key].filter((option) => option !== value) }, page: 1 },
  })));
  if (query.min !== null || query.max !== null) {
    const lower = query.min === null ? "" : "de la " + query.min + " lei";
    const upper = query.max === null ? "" : "până la " + query.max + " lei";
    chips.push({ name: [lower, upper].filter(Boolean).join(" "), id: "price", next: { ...query, min: null, max: null, page: 1 } });
  }
  if (query.rating !== null) {
    chips.push({ name: query.rating.toLocaleString("ro-RO") + "★ și peste", id: "rating", next: { ...query, rating: null, page: 1 } });
  }
  if (query.discounted && route !== "/oferte") {
    chips.push({ name: "Cu reducere", id: "discount", next: { ...query, discounted: false, page: 1 } });
  }
  if (!chips.length) return null;
  return <ul className="catalogue-chips" aria-label="Filtre active">
    {chips.map(({ name, id, next }) => (
      <li key={id}><Link scroll={false} href={catalogueHref(route, next)} aria-label={"Elimină filtrul " + name}>{name}<X aria-hidden="true" /></Link></li>
    ))}
    <li><Link scroll={false} className="catalogue-reset" href={reset}>Șterge filtrele</Link></li>
  </ul>;
}

function CataloguePagination({ query, route, totalPages }: { query: CatalogueQuery; route: CatalogueRoute; totalPages: number }) {
  if (totalPages <= 1) return null;
  const start = Math.max(1, Math.min(query.page - 2, totalPages - 4));
  const numbers = [...new Set([1, ...Array.from({ length: Math.min(totalPages, 5) }, (_, index) => start + index), totalPages])].sort((a, b) => a - b);
  const href = (page: number) => catalogueHref(route, { ...query, page }) + "#catalogue-results";
  return <nav className="catalogue-pagination" aria-label="Paginare">
    {query.page > 1 && <Link href={href(query.page - 1)} aria-label="Pagina anterioară"><ChevronLeft aria-hidden="true" /></Link>}
    {numbers.map((page, index) => (
      <div key={page}>
        {index > 0 && page - numbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
        <Link href={href(page)} aria-label={"Pagina " + page} aria-current={page === query.page ? "page" : undefined}>{page}</Link>
      </div>
    ))}
    {query.page < totalPages && <Link href={href(query.page + 1)} aria-label="Pagina următoare"><ChevronRight aria-hidden="true" /></Link>}
  </nav>;
}

export async function CataloguePage({ params, route, category, discovery }: { params: CatalogueParams; route: CatalogueRoute; category?: string; discovery?: React.ReactNode }) {
  const remote = await websiteListing<{
    query: CatalogueQuery; items: ShopProduct[]; total: number; totalPages: number; bounds: [number, number]; groups: FacetGroup[];
  }>(category ? route + "/" + category : route, params);
  const query = remote?.query ?? readCatalogueQuery(params, category);
  const cleanQuery = readCatalogueQuery(query.search ? { q: query.search } : {});
  const reset = catalogueHref(route, {...cleanQuery,vehicleId:query.vehicleId,vehicleVariant:query.vehicleVariant});
  const vehicle = query.vehicleId ? vehicleRepository.byId(query.vehicleId) : undefined;
  const contextCategory = query.choices.categorie.length === 1
    ? shopCategories.find(({ id }) => query.choices.categorie.includes(id)) : undefined;
  const universe = query.choices.univers.length === 1
    ? universes.find(({ slug }) => query.choices.univers.includes(slug)) : undefined;
  const activeVariant=vehicle?pickVehicleVariant(vehicle.listing.variants,vehicle.listing.primaryVariantId,{id:query.vehicleVariant}):undefined;
  const snapshot=vehicle&&activeVariant?{...vehicle.definition,year:activeVariant.year,version:activeVariant.version}:undefined;
  const baseMatches = remote ? [] : (query.search ? catalogueRepository.search(query.search) : catalogueRepository.all()).filter(item=>{
    if(!query.vehicleId)return true;
    if(!vehicle?.definition.accessoryIds.includes(item.slug)&&!vehicle?.definition.accessoryIds.includes(item.id))return false;
    return !query.vehicleFit||evaluateCompatibility(snapshot,item.compatibility,true).status===query.vehicleFit;
  });
  const serviceCatalogue = route === "/service/piese-consumabile" || route === "/service/outlet";
  const offersOnly = route === "/oferte" || route === "/service/outlet";
  const scoped = serviceCatalogue ? baseMatches.filter(item => serviceParts.includes(item.categoryId)) : baseMatches;
  const offeredProducts = offersOnly ? scoped.filter(({ discountPercentage }) => discountPercentage > 0) : scoped;
  const matches = orderCatalogue(selectCatalogue(offeredProducts, query), query.sort);
  const pageSize = query.view === "list" ? 12 : 8;
  const total = remote?.total ?? matches.length;
  const totalPages = remote?.totalPages ?? Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(query.page, totalPages);
  const groups = remote?.groups ?? buildFacets(offeredProducts, query);
  const priceSamples = offeredProducts.length ? offeredProducts.map(({ price }) => price / 100) : [0, 6000];
  const bounds = remote?.bounds ?? [
    Math.floor(Math.min(...priceSamples, query.min ?? Infinity, query.max ?? Infinity)),
    Math.ceil(Math.max(...priceSamples, query.min ?? 0, query.max ?? 0)),
  ] as const;
  const previewWithoutPrices = bounds[0] === 0 && bounds[1] === 0 &&
    !!remote?.items.length && remote.items.every((product) => product.catalogueOnly);
  const displayedGroups = previewWithoutPrices ? groups.map((group) => group.key === "disponibilitate"
    ? { ...group, options: group.options.map((option) => option.value === "unavailable"
      ? { ...option, name: "Stoc necunoscut" }
      : option) }
    : group) : groups;
  const heading = route === "/cautare"
    ? query.search ? "Rezultate pentru „" + query.search + "”" : "Caută în catalog"
    : vehicle ? "Accesorii pentru "+vehicle.definition.manufacturer+" "+vehicle.definition.model : contextCategory?.name ?? universe?.name ?? (offersOnly ? "Produse la ofertă" : serviceCatalogue ? "Piese pentru întreținere și reparații" : "Toate echipamentele");

  return <main className="catalogue" id="continut" data-listing-source={remote?"api":"fixture"}>
    <section className="catalogue-hero" aria-labelledby="catalogue-title">
      <Photo file={serviceCatalogue ? "hero/service-hero.webp" : universe ? universeHeroes[universe.slug] : catalogueHeroImage} sizes="100vw" preload />
      <div className="catalogue-shell catalogue-hero-copy">
        <h1 id="catalogue-title">{heroTitles[route]}</h1>
        <p>{serviceCatalogue ? "Selecție demonstrativă din catalogul EST BIKE." : "Tot ce ai nevoie pentru aventură, pe uscat, zăpadă sau apă."}</p>
        {universe && <p className="catalogue-hero-universe">Universul {universe.name}</p>}
      </div>
    </section>
    {!serviceCatalogue && <ShoppingBenefits />}
    <div className="catalogue-shell">
      <nav className="catalogue-breadcrumbs" aria-label="Navigare contextuală">
        <Link href="/">Acasă</Link><ChevronRight aria-hidden="true" />
        {serviceCatalogue && <><Link href="/service">Service</Link><ChevronRight aria-hidden="true" /></>}
        {contextCategory ? <><Link href={route}>{shopBreadcrumbs[route]}</Link><ChevronRight aria-hidden="true" /><span aria-current="page">{contextCategory.name}</span></>
          : <span aria-current="page">{shopBreadcrumbs[route]}</span>}
      </nav>
      <div className="catalogue-layout">
        <CatalogueFilters groups={displayedGroups} query={query} bounds={previewWithoutPrices ? null : bounds} route={route} />
        <section className="catalogue-results" id="catalogue-results" aria-labelledby="catalogue-results-title">
          <div className="catalogue-results-top">
            <div className="catalogue-results-heading">
              <h2 id="catalogue-results-title">{heading}</h2>
              <p>{total} {total === 1 ? "produs" : "produse"} <span>· {previewWithoutPrices ? "Catalog importat, previzualizare locală" : "Date demonstrative"}</span></p>
            </div>
            {serviceCatalogue && <ArrowLink href={serviceHref("cerere-produs")}>Nu găsești piesa?</ArrowLink>}
            <CatalogueToolbar query={{ ...query, page }} route={route} />
          </div>
          {discovery}
          {(route === "/cautare" || vehicle) && <form className="catalogue-search" action={route}>
            {vehicle&&<><input type="hidden" name="definitie" value={vehicle.definition.id}/><input type="hidden" name="oem" value="1"/>{query.vehicleVariant&&<input type="hidden" name="varianta" value={query.vehicleVariant}/>}</>}
            <label htmlFor="catalogue-search">Caută în catalog</label>
            <input id="catalogue-search" name="q" type="search" maxLength={120} defaultValue={query.search} placeholder="Nume, brand, cod produs sau categorie" />
            {vehicle&&<label>Compatibilitate<select name="potrivire" defaultValue={query.vehicleFit??""}><option value="">Toate</option><option value="verified">Verificată</option><option value="review">Necesită verificare</option><option value="incompatible">Incompatibil</option></select></label>}
            <button type="submit" className="catalogue-small-button"><Search aria-hidden="true" /> Caută</button>
          </form>}
          <CatalogueChips query={query} route={route} reset={reset} groups={displayedGroups} />
          {total > 0 ? <>
            <ProductGrid products={remote?.items ?? matches.slice((page - 1) * pageSize, page * pageSize)} view={query.view} />
            <CataloguePagination query={{ ...query, page }} route={route} totalPages={totalPages} />
          </> : <div className="catalogue-empty">
            <Search aria-hidden="true" /><h3>Niciun produs găsit</h3>
            <p>Încearcă o altă căutare sau ajustează filtrele.</p>
            <ArrowLink href={query.search ? "/echipamente" : reset}>{query.search ? "Vezi toate echipamentele" : "Resetează filtrele"}</ArrowLink>
          </div>}
        </section>
      </div>
    </div>
  </main>;
}
