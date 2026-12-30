import { registerCounts } from "../../lib/register-counts";
import Link from "next/link";
import { Box, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink } from "../../components/actions";
import { FilterToolbar } from "../../components/filter-toolbar";
import { Feedback, PageHeader, Pagination } from "../../components/management";
import { Action, Field, TextField } from "../../components/operations";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { grants } from "../../lib/operations";
import { pageQuery, reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { loadBrands, loadCategories } from "../catalogue-taxonomy/data";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { categoryHierarchy } from "../catalogue-taxonomy/model";
import { catalogueHref, cataloguePath, catalogueStatus, catalogueView, issues, knownKey, scopes, sorts, statuses, stocks, universes,
  type CatalogueQuery, type CatalogueView } from "./model";
import { CataloguePreferences, SavedCatalogueViews } from "./preferences";
import { CatalogueExport, CatalogueFilterPanel, CatalogueSearch } from "./operations";
import { productColumns, productRow, variantColumns, variantRow } from "./rows";
import { BulkHistory, CatalogueReports, CatalogueSummary, CatalogueSupport, CatalogueTabs, QualityTable } from "./panels";
import { CatalogueTable } from "./table";
import type { Filters } from "./contracts";
import "./catalogue.css";

type Choice = { id: string; name: string };
export function CatalogueHeading({ actions }: { actions?: ReactNode }) {
  return <><nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Catalog și stocuri / Catalog produse</nav>
    <PageHeader title="Catalog produse" description="Echipamente, accesorii, piese și consumabile din magazin."
      icon={<Box size={25} aria-hidden="true" />} actions={actions} /></>;
}

export async function ProductCatalogue({ api, principal, query, create }: {
  api: Km0Api; principal: Principal; query: CatalogueQuery; create?: boolean;
}) {
  const view = catalogueView(query.view);
  const smartBill = view === "smartbill" ? await api.get("/v1/staff/catalogue/smartbill", {}).catch(() => undefined) : undefined;
  const smartBillActive = smartBill?.status === "available";
  const variantView = view === "variante" || smartBillActive;
  const catalogueList = view === "produse" || variantView || view === "completitudine";
  const canEdit = hasAllPermissions(principal, grants.product);
  const canPrice = hasAllPermissions(principal, ["pricing.read"]);
  const canReadStock = hasAllPermissions(principal, ["inventory.read", "locations.read"]);
  const canSupplier = hasAllPermissions(principal, ["suppliers.manage"]);
  const canExport = hasAllPermissions(principal, ["catalogue.export"]);
  const canBulk = hasAllPermissions(principal, ["catalogue.bulk"]);
  const canPublish = hasAllPermissions(principal, grants.publishProduct);
  const canVerify = hasAllPermissions(principal, ["catalogue.smartbill.verify"]);
  const { limit, offset } = pageQuery(query.offset, query.limit);
  const status = catalogueStatus(query.status);
  const filters: Filters = {
    limit, offset, q: query.q?.trim().slice(0, 120) || undefined, productId: reference(query.productId),
    categoryId: reference(query.categoryId), descendants: query.descendants === "1" && reference(query.categoryId) ? "1" : undefined,
    brandId: reference(query.brandId), status: status === "demo" ? undefined : status, universe: knownKey(query.universe, universes),
    sort: knownKey(query.sort, sorts), gtin: query.gtin === "missing" || query.gtin === "present" ? query.gtin : undefined,
    smartBill: smartBillActive ? knownKey(query.smartBill, smartBillStates) : undefined,
    supplierId: canSupplier ? reference(query.supplierId) : undefined, stock: canReadStock ? knownKey(query.stock, stocks) : undefined,
    issue: knownKey(query.issue, issues), scope: status === "demo" ? "demo" : knownKey(query.scope, scopes) ?? (status ? "all" : undefined),
  };
  const state: CatalogueQuery = Object.fromEntries(Object.entries({ ...filters, view: view === "produse" ? undefined : view })
    .flatMap(([key, value]) => value === undefined || key === "offset" ? [] : [[key, String(value)]]));
  const directory = catalogueList || create;
  const [metrics, preferences, categories, brands, products, variants, history, supplierPage] = await Promise.all([
    api.get("/v1/staff/catalogue/summary", {}).catch(() => undefined),
    api.get("/v1/staff/catalogue/views", {}).catch(() => undefined),
    directory ? loadCategories(api) : [],
    directory ? loadBrands(api) : [],
    view === "produse" || view === "completitudine" ? api.get("/v1/staff/catalogue/products", { query: filters }) : undefined,
    variantView ? api.get("/v1/staff/catalogue/variants", { query: filters }) : undefined,
    view === "operatiuni" && canBulk ? api.get("/v1/staff/catalogue/bulk", { query: { limit, offset } }) : undefined,
    directory && canSupplier ? api.get("/v1/staff/suppliers", { query: { limit: 100 } }).catch(() => undefined) : undefined,
  ]);
  const supplierChoices = supplierPage?.items.map(item => ({ id: item.id, name: item.name })) ?? [];
  const selectedSupplier = filters.supplierId && !supplierChoices.some(item => item.id === filters.supplierId)
    ? (await api.get("/v1/staff/suppliers", { query: { q: filters.supplierId, limit: 1 } }).catch(() => undefined))?.items.find(item => item.id === filters.supplierId)
    : undefined;
  if (selectedSupplier) supplierChoices.push(selectedSupplier);
  const hierarchy = categoryHierarchy(categories);
  const categoryChoices = categories.map(item => ({
    id: item.id, name: [...(hierarchy.ancestors.get(item.id) ?? []).map(parent => parent.name), item.name].join(" / "),
  }));
  const operationalCategories = categoryChoices.filter(item => categories.some(category => category.id === item.id && !category.isDemo));
  const dataset = products ?? variants;
  const footer = dataset && <Pagination base={cataloguePath} state={state} page={dataset} resize />;
  const createHref = catalogueHref(state, cataloguePath + "/nou");
  const returnTo = catalogueHref({ ...state, offset: offset || undefined });
  const bare = !create && !Object.values(query).some(value => value !== undefined);
  const isFiltered = Object.entries(filters).some(([key, value]) => !["limit", "offset", "sort"].includes(key) && value !== undefined);
  const contextKey = JSON.stringify([state, offset]);
  return <CataloguePreferences initial={preferences ?? { revision: 0, configuration: {} }} current={state} bare={bare}
    canStock={canReadStock} canSupplier={canSupplier}>
    <div className="taxonomy catalogue-centre">
      <CatalogueHeading actions={<>
        <SavedCatalogueViews />
        <CatalogueExport input={{ view: variantView ? "variants" : "products", scope: "page", filters }} allowed={canExport && Boolean(dataset)} />
        {canEdit && <Link className="product-add" href={createHref}><Plus size={17} aria-hidden="true" />Produs nou</Link>}
      </>} />
      {create && <TaxonomyDrawer title="Produs nou" returnTo={returnTo} editable={canEdit}>
        {canEdit && categories.length ? <Action principal={principal} operation="product" title="Creează ciorna">
          <Field name="name" label="Denumire produs" max={120} />
          <label>Categorie<select name="categoryId" aria-label="Categorie" required defaultValue={filters.categoryId ?? ""}>
            <option value="" disabled>Alege categoria</option>{categoryChoices.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select></label>
          <label>Marcă<select name="brandId" defaultValue={filters.brandId ?? ""}>
            <option value="">Fără marcă selectată</option>{brands.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select></label>
          <fieldset className="catalogue-create-options"><legend>Universuri</legend>{Object.entries(universes).map(([id, label]) => <label className="check-field" key={id}>
            <input type="checkbox" name="universeIds" value={id} />{label}</label>)}</fieldset>
          <TextField name="description" label="Descriere" optional max={4000} />
          <p className="taxonomy-soft">Identificatorul URL se generează automat. Variantele și identificatorii se configurează din fișa produsului.</p>
        </Action> : <Feedback title={canEdit ? "Catalogul nu are categorii disponibile" : "Acces restricționat"} />}
      </TaxonomyDrawer>}
      <CatalogueSummary metrics={metrics} />
      <CatalogueTabs active={view} limit={state.limit} />
      {catalogueList && <div className="catalogue-board">
        <CatalogueFilters page={products??variants} view={view} state={state} categories={categoryChoices} brands={brands}
          suppliers={canSupplier ? supplierChoices : undefined} canStock={canReadStock} smartBill={smartBillActive} />
        <div className="catalogue-content">
          {filters.productId && <div className="catalogue-scope"><span>Variantele produsului selectat</span>
            <ActionLink href={catalogueHref({ ...state, productId: undefined })}>Vezi întreg catalogul</ActionLink></div>}
          {products && view === "produse" && <CatalogueTable title="Produse" mode="produse" key={contextKey} filters={filters}
            rows={products.items.map(item => productRow(item, canEdit))} footer={footer} canExport={canExport}
            bulk={canBulk && (canEdit || canPublish) ? { manage: canEdit, publish: canPublish, categories: operationalCategories, brands: brands.filter(brand => !brand.isDemo) } : undefined}
            columns={productColumns(canPrice, canReadStock, canSupplier)} empty={isFiltered ? "Niciun produs nu corespunde filtrelor." : "Catalogul nu are produse."} />}
          {variants && <CatalogueTable title={smartBillActive ? "Verificare SmartBill" : "Variante comerciale"}
            subtitle={smartBillActive ? "Verificarea caută GTIN în nomenclatorul configurat. Starea stocului se gestionează separat." : undefined} mode="variante" key={contextKey} filters={filters}
            rows={variants.items.map(item => variantRow(item, canEdit, supplierChoices, smartBillActive, canVerify))}
            columns={variantColumns(canPrice, canReadStock, canSupplier, smartBillActive)}
            empty={isFiltered ? "Nicio variantă nu corespunde filtrelor." : "Catalogul nu are variante."} footer={footer} canExport={canExport} />}
          {products && view === "completitudine" && <QualityTable rows={products.items} footer={footer} />}
          {view === "produse" && <CatalogueSupport metrics={metrics} canImport={hasAllPermissions(principal, ["imports.read", "pricing.cost.read"])}
            canPrice={canPrice} canPromotions={hasAllPermissions(principal, ["promotions.read"])} />}
        </div>
      </div>}
      {view === "smartbill" && !smartBillActive && <section className="table-card catalogue-section">
        <h2>Sincronizare SmartBill indisponibilă</h2>
        <p className="taxonomy-soft">Poți verifica separat variantele fără GTIN. {smartBill?.reason === "provider_not_configured" ? "Asocierea externă și istoricul sincronizării depind de configurarea integrării SmartBill." : "Starea integrării nu a putut fi citită."}</p>
        <ActionLink href={catalogueHref({ view: "variante", gtin: "missing" })}>Vezi variantele fără GTIN</ActionLink>
      </section>}
      {view === "operatiuni" && <BulkHistory allowed={canBulk} rows={history?.items}
        footer={history && <Pagination base={cataloguePath} state={{ view }} page={history} resize />} />}
      {view === "rapoarte" && <CatalogueReports metrics={metrics} state={state} />}
    </div>
  </CataloguePreferences>;
}

const smartBillStates = { matched: "Asociate", not_found: "Negăsite", conflict: "Conflicte", unchecked: "Neverificate" } as const;

function CatalogueFilters({ page, view, state, categories, brands, suppliers, canStock, smartBill }: {
  page?: object;
  view: CatalogueView; state: CatalogueQuery; categories: Choice[]; brands: Choice[]; suppliers?: Choice[]; canStock: boolean; smartBill: boolean;
}) {
  const advanced = Boolean(state.descendants || state.gtin || state.issue);
  const active = Object.entries(state).some(([key, value]) => !["view", "limit", "productId"].includes(key) && value);
  const hierarchyKey = [state.categoryId, state.brandId, state.universe, state.status, state.gtin, state.issue, state.scope, state.stock, state.supplierId, state.sort, state.descendants, state.smartBill].join("/");
  return <CatalogueFilterPanel>
    <FilterToolbar counts={registerCounts(page,"scope universe categoryId brandId supplierId stock status smartBill gtin issue")} automatic path={cataloguePath} label="Filtre catalog" className="catalogue-filter-form"
      resetHref={active ? catalogueHref({ view: state.view, limit: state.limit, productId: state.productId }) : undefined}>
      <input type="hidden" name="view" value={state.view ?? ""} />
      <input type="hidden" name="limit" value={state.limit} />
      {state.productId && <input type="hidden" name="productId" value={state.productId} />}
      <CatalogueSearch key={view} label={view === "variante" || smartBill ? "Caută variante" : "Caută produse"} query={state.q ?? ""} />
      <div className="catalogue-filter-fields" key={hierarchyKey}>
        <FilterSelect name="scope" label="Tip produs" value={state.scope === "all" ? undefined : state.scope} empty={scopes.all}
            values={Object.entries(scopes).filter(([key]) => key !== "all")} />
        <FilterSelect name="universe" label="Univers" value={state.universe} empty="Toate universurile" values={Object.entries(universes)} />
        <FilterSelect name="categoryId" label="Categorie" value={state.categoryId} empty="Toate categoriile" values={categories.map(item => [item.id, item.name])} />
        <FilterSelect name="brandId" label="Marcă" value={state.brandId} empty="Toate mărcile" values={brands.map(item => [item.id, item.name])} />
        {suppliers && suppliers.length > 0 && <FilterSelect name="supplierId" label="Furnizor" value={state.supplierId} empty="Toți furnizorii" values={suppliers.map(item => [item.id, item.name])} />}
        {canStock && <FilterSelect name="stock" label="Stoc fizic" value={state.stock} empty="Toate soldurile" values={Object.entries(stocks)} />}
        <FilterSelect name="status" label="Stare publicare" value={state.status} empty="Toate stările" values={Object.entries(statuses).filter(([id]) => id !== "demo")} />
        {smartBill && <FilterSelect name="smartBill" label="Verificare SmartBill" value={state.smartBill} empty="Toate stările" values={Object.entries(smartBillStates)} />}
        <FilterSelect name="sort" label="Sortează" value={state.sort} empty="Nume A–Z" values={Object.entries(sorts).filter(([key]) => key !== "name")} />
        <details open={advanced || undefined} className="catalogue-advanced">
          <summary>Filtre avansate</summary>
          {state.categoryId && <label className="check-field"><input type="checkbox" name="descendants" value="1" defaultChecked={Boolean(state.descendants)} />Include subcategoriile</label>}
          <FilterSelect name="gtin" label="Identificare GTIN" value={state.gtin} empty="Toate variantele" values={[["missing", "GTIN necunoscut"], ["present", "GTIN înregistrat"]]} />
          <FilterSelect name="issue" label="Verificare catalog" value={state.issue} empty="Toate produsele" values={Object.entries(issues)} />
          {view !== "variante" && state.gtin && <small className="taxonomy-soft">Include produsele cu cel puțin o variantă care corespunde filtrului.</small>}
        </details>
      </div>
    </FilterToolbar>
  </CatalogueFilterPanel>;
}

function FilterSelect({ name, label, value, empty, values }: {
  name: string; label: string; value?: string; empty: string; values: readonly (readonly [string, string])[];
}) {
  return <label>{label}<select name={name} aria-label={label} defaultValue={value ?? ""}>
    <option value="">{empty}</option>{values.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></label>;
}
