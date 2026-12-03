import { BadgeCheck, ChevronLeft, ChevronRight, Headphones, RotateCcw, Search, ShieldCheck, Truck, X } from "lucide-react";
import Link from "next/link";
import { universes } from "../../lib/adventure";
import {
  catalogueHref, choiceKeys, orderCatalogue, productChoices, readCatalogueQuery, selectCatalogue, type CatalogueParams, type CatalogueQuery,
  type CatalogueRoute, type ChoiceKey,
} from "../../lib/shop/catalogue-query";
import { catalogueHeroImage, catalogueRepository, shopBrands, shopCategories } from "../../lib/shop/repository";
import { availabilityLabels, type ShopProduct } from "../../lib/shop/types";
import { ArrowLink, Photo } from "../visuals";
import { CatalogueFilters, type FacetGroup } from "./catalogue-filters";
import { ProductGrid } from "./catalogue-product-card";
import { CatalogueToolbar } from "./catalogue-toolbar";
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
};

const shopBreadcrumbs: Record<CatalogueRoute, string> = {
  "/echipamente": "Echipamente", "/cautare": "Căutare", "/oferte": "Oferte",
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
      for (const option of new Set(productChoices(product, key))) {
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

function CatalogueChips({ query, route, reset }: { query: CatalogueQuery; route: CatalogueRoute; reset: string }) {
  const chips = choiceKeys.flatMap((key) => query.choices[key].map((value) => ({
    name: namedOptions[key]?.find(([id]) => id === value)?.[1] ?? value,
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

export function CataloguePage({ params, route, category }: { params: CatalogueParams; route: CatalogueRoute; category?: string }) {
  const query = readCatalogueQuery(params, category);
  const cleanQuery = readCatalogueQuery(query.search ? { q: query.search } : {});
  const reset = catalogueHref(route, cleanQuery);
  const contextCategory = query.choices.categorie.length === 1
    ? shopCategories.find(({ id }) => query.choices.categorie.includes(id)) : undefined;
  const universe = query.choices.univers.length === 1
    ? universes.find(({ slug }) => query.choices.univers.includes(slug)) : undefined;
  const baseMatches = query.search ? catalogueRepository.search(query.search) : catalogueRepository.all();
  const offeredProducts = route === "/oferte" ? baseMatches.filter(({ discountPercentage }) => discountPercentage > 0) : baseMatches;
  const matches = orderCatalogue(selectCatalogue(offeredProducts, query), query.sort);
  const pageSize = query.view === "list" ? 12 : 8;
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(query.page, totalPages);
  const groups = buildFacets(offeredProducts, query);
  const priceSamples = offeredProducts.length ? offeredProducts.map(({ price }) => price / 100) : [0, 6000];
  const bounds = [
    Math.floor(Math.min(...priceSamples, query.min ?? Infinity, query.max ?? Infinity)),
    Math.ceil(Math.max(...priceSamples, query.min ?? 0, query.max ?? 0)),
  ] as const;
  const heading = route === "/cautare"
    ? query.search ? "Rezultate pentru „" + query.search + "”" : "Caută în catalog"
    : contextCategory?.name ?? universe?.name ?? (route === "/oferte" ? "Produse la ofertă" : "Toate echipamentele");

  return <main className="catalogue" id="continut">
    <section className="catalogue-hero" aria-labelledby="catalogue-title">
      <Photo file={universe ? universeHeroes[universe.slug] : catalogueHeroImage} sizes="100vw" preload />
      <div className="catalogue-shell catalogue-hero-copy">
        <h1 id="catalogue-title">{heroTitles[route]}</h1>
        <p>Tot ce ai nevoie pentru aventură, pe uscat, zăpadă sau apă.</p>
        {universe && <p className="catalogue-hero-universe">Universul {universe.name}</p>}
      </div>
    </section>
    <ShoppingBenefits />
    <div className="catalogue-shell">
      <nav className="catalogue-breadcrumbs" aria-label="Navigare contextuală">
        <Link href="/">Acasă</Link><ChevronRight aria-hidden="true" />
        {contextCategory ? <><Link href={route}>{shopBreadcrumbs[route]}</Link><ChevronRight aria-hidden="true" /><span aria-current="page">{contextCategory.name}</span></>
          : <span aria-current="page">{shopBreadcrumbs[route]}</span>}
      </nav>
      <div className="catalogue-layout">
        <CatalogueFilters groups={groups} query={query} bounds={bounds} route={route} />
        <section className="catalogue-results" id="catalogue-results" aria-labelledby="catalogue-results-title">
          <div className="catalogue-results-top">
            <div className="catalogue-results-heading">
              <h2 id="catalogue-results-title">{heading}</h2>
              <p>{matches.length} {matches.length === 1 ? "produs" : "produse"} <span>· Date demonstrative</span></p>
            </div>
            <CatalogueToolbar query={{ ...query, page }} route={route} />
          </div>
          {route === "/cautare" && <form className="catalogue-search" action="/cautare">
            <label htmlFor="catalogue-search">Caută în catalog</label>
            <input id="catalogue-search" name="q" type="search" maxLength={120} defaultValue={query.search} placeholder="Nume, brand, cod produs sau categorie" />
            <button type="submit" className="catalogue-small-button"><Search aria-hidden="true" /> Caută</button>
          </form>}
          <CatalogueChips query={query} route={route} reset={reset} />
          {matches.length > 0 ? <>
            <ProductGrid products={matches.slice((page - 1) * pageSize, page * pageSize)} view={query.view} />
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
