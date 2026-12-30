import { DemoConversion } from "../catalogue-taxonomy/demo-conversion";
import { registerCounts } from "../../lib/register-counts";
import { FilterToolbar } from "../../components/filter-toolbar";
import Link from "next/link";
import { ArrowUpRight, Package, Pencil, Search, Tag } from "lucide-react";
import type { components } from "../../../../packages/contracts/api";
import { DataTable, Pagination } from "../../components/management";
import { Action, Field, TextField } from "../../components/operations";
import { searchParams, type RegisterQuery } from "../../components/register";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { grants } from "../../lib/operations";
import { reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { loadBrands, loadCategories, productBrandPortfolio, productCounts } from "../catalogue-taxonomy/data";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { countLabel, counted } from "../catalogue-taxonomy/model";
import { MediaImage } from "../product-workspace/media-image";
import { BrandList, NewBrandName } from "./list";
import { BrandLogo, BrandLogoFields } from "./logo";
import "../catalogue-taxonomy/taxonomy.css";
import "./brands.css";

type Brand = components["schemas"]["ProductBrand"];
type Product = components["schemas"]["Product"];

const panes = {
  produse: "Produse", categorii: "Categorii și universuri", furnizori: "Furnizori", informatii: "Informații suplimentare",
} as const;
const statuses = { draft: "Ciorne", published: "Publicate", demo: "Demonstrative" } as const;
const pageLimit = 8;

function brandHref(path: string, state: RegisterQuery = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) if (value && !(key === "view" && value === "produse")) params.set(key, value);
  return params.size ? path + "?" + params.toString() : path;
}

export function BrandManagerHeading() {
  return <>
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Catalog și stocuri / Mărci de produse</nav>
    <h1 className="taxonomy-title"><span className="taxonomy-icon"><Tag size={28} aria-hidden="true" /></span>Mărci de produse</h1>
  </>;
}

export async function BrandManager({ api, principal, path, id, query }: {
  api: Km0Api; principal: Principal; path: string; id?: string; query: RegisterQuery;
}) {
  const brands = await loadBrands(api);
  const explicit = reference(id === "nou" ? query.brandId : id ?? query.brandId);
  const brand = explicit ? brands.find(item => item.id === explicit) : brands[0];
  const pane = query.view && Object.hasOwn(panes, query.view) ? query.view as keyof typeof panes : "produse";
  const create = id === "nou";
  const edit = Boolean(!create && brand && (query.edit === "1" || reference(id)));
  const canManage = hasAllPermissions(principal, grants.productBrand);
  const categoryId = reference(query.categoryId);
  const filters = searchParams(query);
  const status = query.status && Object.hasOwn(statuses, query.status) ? query.status as keyof typeof statuses : undefined;
  const brandSearch = query.brandSearch?.slice(0, 120);
  const state = { brandId: brand?.id, view: pane, brandSearch };
  const productState = { ...state, categoryId, q: filters.q, status };
  const back = brandHref(path, { ...productState, offset: filters.offset ? String(filters.offset) : undefined });
  const catalogueHref = brand ? "/operatiuni/produse?brandId=" + brand.id : undefined;
  const [counts, products, categories, portfolio] = await Promise.all([
    productCounts(api, brands.map(item => item.id), brand?.id, "brandId"),
    brand && pane === "produse" ? api.get("/v1/staff/products", { query: {
      ...filters, limit: pageLimit, brandId: brand.id, categoryId, status,
    } }) : undefined,
    brand && pane === "produse" ? loadCategories(api) : [],
    brand && pane === "categorii" ? productBrandPortfolio(api, brand.id) : undefined,
  ]);
  const count = brand && counts[brand.id];
  const thumbnailRows = await Promise.all((products?.items ?? []).map(async item => {
    try {
      const workspace = await api.get("/v1/staff/products/{id}/workspace", { params: { id: item.id } });
      return [item.id, workspace.media.find(image => image.role === "product")?.src] as const;
    } catch {
      return [item.id, undefined] as const;
    }
  }));
  const thumbnails = new Map(thumbnailRows);
  const site = (process.env.ESTBIKE_SITE_BASE_URL ?? "http://127.0.0.1:3002").replace(/\/$/, "");
  const directory = new Map<string, { name: string; count: number }>();
  if (portfolio) for (const item of portfolio.items) {
    const current = directory.get(item.categoryId) ?? { name: item.categoryName, count: 0 };
    current.count += 1;
    directory.set(item.categoryId, current);
  }
  return <div className="taxonomy brand-manager">
    <BrandManagerHeading />
    <p className="taxonomy-intro">Gestionează identitatea mărcilor și consultă produsele asociate.</p>
    {query.salvat === "1" && <p className="notice" role="status">Marca a fost salvată.</p>}
    {query.convertit === brand?.id && brand && !brand.isDemo && <p className="notice" role="status">Marca „{brand.name}” este acum reală.</p>}
    <div className="taxonomy-layout">
      <BrandList brands={brands} counts={counts} selected={brand?.id} path={path} initialSearch={brandSearch}
        create={canManage ? brandHref(path + "/nou", state) : undefined} />
      <div className="taxonomy-detail">
        {brand ? <>
          <section className="table-card taxonomy-category">
            <header className="taxonomy-section-head">
              <div className="taxonomy-heading"><BrandLogo {...brand} variant="header" /><div>
                <h2>{brand.name} {brand.isDemo && <span className="demo-tag">Demo</span>}</h2><p>{brand.slug}{count && <> · {count.more ? "peste " : ""}{counted(count.value)} {count.value === 1 ? "produs" : "produse"}</>}</p>
              </div></div>
              <div className="taxonomy-tools">
                <Link className="taxonomy-action" href={catalogueHref!}>Vezi produsele <ArrowUpRight size={15} aria-hidden="true" /></Link>
                {canManage && brand.isDemo && <DemoConversion key={brand.id}
                  entry={{ kind: "brand", id: brand.id, name: brand.name, version: brand.version }}
                  destination={back + "&convertit=" + brand.id} />}
                {canManage && <Link className="taxonomy-action action-button" href={brandHref(path, {
                  ...productState, offset: filters.offset ? String(filters.offset) : undefined, edit: "1",
                })} scroll={false} prefetch={false}><Pencil size={15} aria-hidden="true" />Editează</Link>}
              </div>
            </header>
            <BrandInformation brand={brand} />
            {hasAllPermissions(principal, ["promotions.read", "promotions.policies", "promotions.margin"]) &&
              <Link className="taxonomy-action" href="/operatiuni/promotii?view=politici">
                Politici promoționale <ArrowUpRight size={15} aria-hidden="true" />
              </Link>}
          </section>
          <nav className="taxonomy-subtabs" aria-label="Secțiunile mărcii">
            {Object.entries(panes).map(([key, title]) => <Link key={key} href={brandHref(path, { ...state, view: key })}
              prefetch={false} scroll={false} aria-current={pane === key ? "page" : undefined}>{title}
              {key === "produse" && count && ` (${countLabel(count)})`}
              {key === "categorii" && portfolio && !portfolio.hasMore && ` (${counted(directory.size)})`}</Link>)}
          </nav>
          {products && <section className="table-card taxonomy-table-card">
            <header className="taxonomy-section-head"><div><h2>Produsele mărcii</h2></div>
              <Link className="taxonomy-action action-button" href={catalogueHref!}>Vezi toate produsele <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </header>
            <FilterToolbar counts={registerCounts(products,"categoryId status")} automatic path={path} className="taxonomy-filters brand-product-filters" label="Filtre produse"
              resetHref={brandHref(path,{...state,limit:String(pageLimit)})}>
              <input name="limit" type="hidden" value={pageLimit}/>
              <input type="hidden" name="brandId" value={brand.id} />
              {brandSearch && <input type="hidden" name="brandSearch" value={brandSearch} />}
              <label className="taxonomy-search"><Search size={17} aria-hidden="true" /><input type="search" name="q" defaultValue={filters.q}
                maxLength={120} placeholder="Caută produs sau SKU…" aria-label="Caută produs sau SKU" /></label>
              <label className="km0-field">Categorie<select name="categoryId" defaultValue={categoryId ?? ""}><option value="">Toate categoriile</option>
                {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label className="km0-field">Publicare<select name="status" defaultValue={status ?? ""}><option value="">Toate stările</option>
                {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            </FilterToolbar>
            <DataTable label="Produsele mărcii" columns={["Produs", "Cod produs", "Categorie", "Status", "Acțiuni"]}
              emptyCell={<div className="taxonomy-empty">{categoryId || status || filters.q ? "Niciun produs pentru filtrele alese." : "Marca nu are produse asociate."}</div>}
              rows={products.items.map(item => brandProductRow(item, thumbnails.get(item.id), site))} />
            <Pagination base={path} state={productState} page={products} />
          </section>}
          {portfolio && <section className="table-card taxonomy-table-card">
            <header className="taxonomy-section-head"><div><h2>Categorii și universuri</h2>
              <p>Categorii deduse din produsele asociate mărcii.{portfolio.hasMore && " Numerele reflectă primele 500 de produse."}</p></div></header>
            <DataTable label="Categoriile mărcii" columns={["Categorie", "Produse", "Acțiuni"]}
              emptyCell={<div className="taxonomy-empty">Marca nu are produse din care să rezulte categorii.</div>}
              rows={Array.from(directory).sort((a, b) => a[1].name.localeCompare(b[1].name, "ro")).map(([id, entry]) => ({
                key: id, cells: [entry.name, counted(entry.count), <Link key="open" className="taxonomy-icon-action"
                  href={brandHref(path, { ...state, view: "produse", categoryId: id })} title="Vezi produsele din categorie"
                  aria-label={`Vezi produsele mărcii din ${entry.name}`}><ArrowUpRight size={16} aria-hidden="true" /></Link>],
              }))} />
            <p className="taxonomy-soft">Distribuția pe universuri și universurile aprobate pentru marcă nu sunt furnizate de API.</p>
          </section>}
          {pane === "furnizori" && <section className="table-card taxonomy-table-card">
            <header className="taxonomy-section-head"><div><h2>Furnizori</h2><p>Asocierile dintre marcă și cataloagele furnizorilor nu sunt furnizate de API.</p></div>
              {hasAllPermissions(principal, grants.supplier) && <Link className="taxonomy-action" href="/operatiuni/furnizori">
                Registrul furnizorilor <ArrowUpRight size={15} aria-hidden="true" /></Link>}</header>
          </section>}
          {pane === "informatii" && <section className="table-card taxonomy-table-card">
            <header className="taxonomy-section-head"><div><h2>Informații suplimentare</h2></div></header>
            <p className="taxonomy-soft">Site-ul oficial, aliasurile, configurarea SEO, vizibilitatea și istoricul mărcii nu sunt furnizate de API.</p>
          </section>}
        </> : <section className="table-card taxonomy-empty">
          <Tag size={25} aria-hidden="true" /><h2>{brands.length ? "Marca nu a fost găsită" : "Nicio marcă disponibilă"}</h2>
          <p>{brands.length ? "Alege o marcă din listă." : "Mărcile create în catalog vor apărea aici."}</p>
        </section>}
      </div>
    </div>
    {(create || edit) && <TaxonomyDrawer key={create ? "new" : brand?.id} title={create ? "Marcă nouă" : "Editează marca"} returnTo={back} editable={canManage}>
      {canManage ? <Action principal={principal} operation={create ? "productBrand" : "renameBrand"} target={create ? undefined : brand?.id}
        title={create ? "Creează marca" : "Salvează marca"} confirmation={create ? "Creezi această marcă în catalog?" : undefined}>
        {!create && brand && <><input type="hidden" name="expectedName" value={brand.name} />
          <input type="hidden" name="version" value={brand.version} /><input type="hidden" name="brandView" value={pane} /></>}
        {create ? <NewBrandName brands={brands.map(item => item.name)} /> : <Field name="name" label="Nume marcă" max={120} value={brand?.name} />}
        <p className="taxonomy-soft">{create ? "Identificatorul URL se generează automat la salvare." : `Identificator URL existent: ${brand?.slug ?? "—"}.`}</p>
        <TextField name="brandDescription" label="Descrierea mărcii" optional max={4000} value={create ? undefined : brand?.description ?? undefined} />
        <BrandLogoFields current={create ? undefined : brand} />
      </Action> : <p className="taxonomy-soft">Contul tău poate consulta mărcile.</p>}
    </TaxonomyDrawer>}
  </div>;
}

function BrandInformation({ brand }: { brand: Brand }) {
  return <div className="taxonomy-info">
    <h3>Informații marcă</h3>
    <div className="brand-profile">
      <dl><div><dt>Nume marcă</dt><dd>{brand.name}</dd></div>
        <div><dt>Identificator URL</dt><dd>{brand.slug}</dd></div></dl>
      <div className="brand-profile-logo"><span>Logo marcă</span><BrandLogo {...brand} variant="profile" />
        {!brand.hasLogo && <small>Fără logo</small>}</div>
    </div>
    <dl className="brand-description"><div><dt>Descriere</dt><dd>{brand.description || "Fără descriere"}</dd></div></dl>
  </div>;
}

function brandProductRow(item: Product, thumbnail: string | undefined, site: string) {
  const href = "/operatiuni/produse/" + item.id;
  return { key: item.id, cells: [
    <Link key="product" href={href} className="taxonomy-product-name brand-product-name">
      <span className="brand-product-thumbnail">{thumbnail ? <MediaImage src={thumbnail} site={site} /> : <Package size={17} aria-hidden="true" />}</span>{item.name}
    </Link>,
    item.sku ?? "—", <span key="category" className="taxonomy-chip">{item.categoryName}</span>,
    <span key="status" className="taxonomy-chip" data-positive={Boolean(item.publishedAt) || undefined}>{item.publishedAt ? "Publicat" : "Ciornă"}</span>,
    <Link key="action" href={href} className="taxonomy-icon-action" aria-label={`Deschide ${item.name}`} title="Deschide fișa"><ArrowUpRight size={16} aria-hidden="true" /></Link>,
  ] };
}
