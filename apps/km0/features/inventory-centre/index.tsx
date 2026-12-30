import { registerCounts } from "../../lib/register-counts";
import Link from "next/link";
import { Eye, History, Layers, Plus, SlidersHorizontal } from "lucide-react";
import { ActionLink, IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { FilterToolbar } from "../../components/filter-toolbar";
import { ApiFailure, DataTable, Feedback, PageHeader, Pagination, ValueList } from "../../components/management";
import { Action, Field } from "../../components/operations";
import { searchParams } from "../../components/register";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { grants, locationCapabilities } from "../../lib/operations";
import { dateTime, reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { capabilities, units } from "../product-workspace/inventory-data";
import type { RegisterProps } from "../supply";
import { inventoryCatalogue, stockRows, type Location } from "./data";
import { StockAdjustment, StockInspector } from "./drawers";
import { completeStock, inventoryHref, inventoryTab, movementPath, stockPath, type InventoryQuery } from "./model";
import { InventoryReports, InventorySummary, InventoryTabs, LocationsPanel, StockPanels } from "./panels";
import { Reservations } from "./reservations";
import { StockIdentity, StockTable } from "./stock";
import "./inventory-centre.css";

const site = (process.env.ESTBIKE_SITE_BASE_URL ?? "http://127.0.0.1:3002").replace(/\/$/, "");

export function InventoryHeading({ movements = false, actions }: { movements?: boolean; actions?: React.ReactNode }) {
  return <><nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Catalog și stocuri /
    {movements ? <><Link href={stockPath}> Stocuri și locații</Link> / Istoricul mișcărilor de stoc</> : " Stocuri și locații"}
  </nav><PageHeader title={movements ? "Istoricul mișcărilor de stoc" : "Stocuri și locații"}
    icon={movements ? <History size={26} aria-hidden="true" /> : <Layers size={26} aria-hidden="true" />}
    description={movements ? "Consultă mișcările înregistrate, cantitățile și operatorii pe depozit." :
      "Gestionează stocurile, disponibilitatea și operațiunile de inventar pe locații."} actions={actions} /></>;
}

export async function InventoryCentre({ api, principal, path, id, query }: RegisterProps) {
  const tab = inventoryTab(path === movementPath, query.view);
  const directory = await api.get("/v1/staff/locations", {});
  const warehouses = directory.items.filter(item => item.capabilities.includes("warehouse"));
  const locationOptions = tab === "locatii" && !id ? directory.items : warehouses;
  const location = query.location ? locationOptions.find(item => item.id === query.location) : warehouses[0] ?? locationOptions[0];
  const warehouse = location?.capabilities.includes("warehouse") ? location : undefined;
  const scope = { location: warehouse?.id };
  const canAdjust = hasAllPermissions(principal, grants.stock);
  const canCreate = hasAllPermissions(principal, grants.location);
  const search = searchParams(query);
  const limit = String(search.limit);
  const state = { ...scope, q: search.q, limit, offset: search.offset ? String(search.offset) : undefined };
  const selection = { ...state, location: location?.id };
  const adjustHref = warehouse && canAdjust ? inventoryHref(stockPath + "/ajustare", state) : undefined;
  const stockReturn = inventoryHref(stockPath, state);
  const locationsReturn = inventoryHref(stockPath, { view: "locatii", ...scope, limit });
  const create = id === "depozit-nou" || query.locatieNoua === "1";
  const actions = <>
    {canCreate && <ActionLink href={locationsReturn + "&locatieNoua=1"}><Plus size={16} aria-hidden="true" />Locație nouă</ActionLink>}
    {adjustHref && <Link className="product-add" href={adjustHref}><SlidersHorizontal size={17} aria-hidden="true" />Ajustează stocul</Link>}
  </>;
  const params = warehouse ? { locationId: warehouse.id } : undefined;
  const stock = params && tab === "stocuri" ? await api.get("/v1/staff/inventory/{locationId}/stock", { params, query: search }) : undefined;
  const complete = params
    ? !search.q && stock && stock.offset === 0 && !stock.hasMore ? stock :
      await api.get("/v1/staff/inventory/{locationId}/stock", { params, query: { limit: 100, offset: 0 } }).catch(() => undefined)
    : undefined;
  const summary = completeStock(complete);
  const catalogue = inventoryCatalogue(api, hasAllPermissions(principal, ["products.read"]));
  const inspect = reference(query.inspectie);
  const variant = reference(query.variant);
  const movementVariant = tab === "miscari" ? variant : undefined;
  const inspectUrl = (variantId: string, sku: string) => inventoryHref(stockPath, { ...state, inspectie: variantId, sku });
  const rowMetadata = stock ? await stockRows(catalogue, stock.items) : [];

  return <div className="taxonomy inventory-centre">
    <InventoryHeading movements={tab === "miscari"} actions={actions} />
    {query.miscare === "salvata" && <p className="notice" role="status">Mișcarea a fost înregistrată în istoricul depozitului.</p>}
    {query.locatie === "salvata" && <p className="notice" role="status">Locația a fost creată.</p>}
    <InventorySummary summary={summary} location={warehouse} active={directory.hasMore ? undefined : directory.items.length} />
    <InventoryTabs tab={tab} location={warehouse?.id} limit={limit} />
    {tab === "stocuri" && <div className="stock-centre-board">
      <FilterPanel page={stock} path={stockPath} warehouses={warehouses} state={selection} missing={query.location} />
      {warehouse && stock ? <StockTable rows={rowMetadata} site={site} location={warehouse} page={stock} state={state} canAdjust={canAdjust}
        total={!search.q && summary ? complete?.items.length : stock.offset === 0 && !stock.hasMore ? stock.items.length : undefined} /> : <UnavailableLocation requested={query.location} />}
    </div>}
    {tab === "stocuri" && warehouse && <StockPanels location={warehouse} summary={summary} adjust={adjustHref} inspect={inspectUrl}
      zero={summary ? (complete?.items ?? []).filter(item => item.physicalQuantity === 0) : []} />}
    {tab === "locatii" && <LocationsPanel locations={directory.items} location={location} summary={summary} incomplete={directory.hasMore} limit={limit} />}
    {tab === "miscari" && <MovementWorkspace api={api} warehouse={warehouse} warehouses={warehouses}
      selection={selection} missing={query.location} variantId={movementVariant} movementId={reference(query.miscareId)} />}
    {tab === "rezervari" && (warehouse ? await Reservations({ api,principal,path,query,warehouse,warehouses,canAdjust }) : <UnavailableLocation requested={query.location} />)}
    {tab === "rapoarte" && <InventoryReports location={warehouse} summary={summary} />}
    {create && <TaxonomyDrawer title="Locație nouă" returnTo={locationsReturn} editable={canCreate}>
      {canCreate ? <Action principal={principal} operation="location" title="Creează locația">
        <input type="hidden" name="returnInventory" value="1" />
        <Field name="name" label="Denumire locație" max={120} />
        <fieldset><legend>Funcțiile locației</legend>{locationCapabilities.map(value => <label key={value} className="check-field">
          <input name="capabilities" type="checkbox" value={value} defaultChecked={value === "warehouse"} />{capabilities[value]}
        </label>)}</fieldset>
        <p className="taxonomy-soft">Identificatorul URL se generează automat.</p>
      </Action> : <Feedback title="Acces restricționat" />}
    </TaxonomyDrawer>}
    {id === "ajustare" && (warehouse && canAdjust ? await Adjustment({ api, warehouse, variant, state, catalogue }) :
      <TaxonomyDrawer title="Ajustează stocul" returnTo={stockReturn}><Feedback title={canAdjust ? "Depozit indisponibil" : "Acces restricționat"} /></TaxonomyDrawer>)}
    {tab === "stocuri" && !id && inspect && warehouse && await Inspection({ api, warehouse, variant: inspect, sku: query.sku, state, catalogue, canAdjust })}
  </div>;
}

function FilterPanel({ page, path, warehouses, state, missing, variantId, title = "Filtre stocuri" }: {
  page?: object; path: string; warehouses: Location[]; state: InventoryQuery; missing?: string; variantId?: string; title?: string;
}) {
  const value = state.location ?? "";
  const lookup = path === movementPath ? "Caută produs, SKU sau motiv" : "Caută produs sau SKU";
  return <aside className="table-card stock-centre-section stock-centre-filters">
    <h2>{title}</h2>
    <FilterToolbar counts={registerCounts(page,"location")} automatic path={path} label={title} className="stock-centre-filter-form" resetFields={["q"]}
      resetHref={state.q || variantId ? inventoryHref(path, { location: value, limit: state.limit }) : undefined}>
      <input type="hidden" name="limit" value={state.limit} />
      {variantId && <input type="hidden" name="variant" value={variantId} />}
      <SearchInput name="q" label={lookup} placeholder={path === movementPath ? "Produs, SKU sau motiv…" : "Produs sau SKU…"} defaultValue={state.q} maxLength={120} />
      <label className="stock-centre-field">Depozit
        <select name="location" defaultValue={value} key={value} aria-label="Depozit">
          {!value && <option value="" disabled>{missing ? "Depozit indisponibil" : "Alege depozitul"}</option>}
          {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      {variantId && <small className="taxonomy-soft">Registru filtrat pe varianta selectată</small>}
    </FilterToolbar>
  </aside>;
}

function UnavailableLocation({ requested }: { requested?: string }) {
  return <Feedback title={requested ? "Depozit indisponibil" : "Niciun depozit disponibil"}>
    {requested ? "Alege un depozit activ la care ai acces." : "Stocul fizic se afișează pentru depozitele la care ai acces."}
  </Feedback>;
}

async function MovementWorkspace({ api, warehouse, warehouses, selection, missing, variantId, movementId }: {
  api: RegisterProps["api"]; warehouse?: Location; warehouses: Location[];
  selection: InventoryQuery; missing?: string; variantId?: string; movementId?: string;
}) {
  const state = { ...selection, variant: variantId };
  const returnTo = inventoryHref(movementPath, state);
  const params = warehouse && { locationId: warehouse.id };
  const [page, detail] = await Promise.all([
    params && api.get("/v1/staff/inventory/{locationId}/movements", {
      params, query: { ...searchParams(selection), variantId },
    }),
    params && movementId && api.get("/v1/staff/inventory/{locationId}/movements", {
      params, query: { movementId, limit: 1 },
    }).then(({ items }) => items.find(item => item.id === movementId))
      .catch((error: unknown) => ({ error })),
  ]);
  return <div className="stock-centre-board">
    <FilterPanel page={page} path={movementPath} warehouses={warehouses} state={selection} missing={missing} variantId={variantId} title="Filtre mișcări" />
    {warehouse && page ? <section className="table-card taxonomy-table-card stock-centre-section stock-centre-table">
      <div className="taxonomy-section-head"><div><h2>Mișcări de stoc</h2><p>{warehouse.name} · Istoric în ordinea înregistrării</p></div>
        <ActionLink href={inventoryHref(stockPath, { location: warehouse.id, limit: selection.limit })}>Vezi stocul fizic</ActionLink></div>
      <DataTable label="Registrul mișcărilor de stoc" columns={["Înregistrat", "Produs / SKU", "Mișcare", "Înainte → După", "Motiv", "Operator", "Acțiuni"]}
        emptyCell={<p className="stock-centre-empty">{selection.q || variantId ? "Nicio mișcare pentru filtrele alese." : "Nu există mișcări înregistrate în depozit."}</p>}
        rows={page.items.map(item => ({
          key: item.id, cells: [
            dateTime(item.recordedAt), <div key="identity">{item.product}<small className="stock-centre-sku">{item.sku}</small></div>,
            <strong key="delta" className={item.delta > 0 ? "quantity-in" : "quantity-out"}>{item.delta > 0 ? "+" : "−"}{Math.abs(item.delta)}</strong>,
            `${item.physicalBefore} → ${item.physicalAfter} buc.`, item.reason, item.operator,
            <IconAction key="details" label={`Vezi detaliile mișcării pentru ${item.sku}`}
              href={inventoryHref(movementPath, { ...state, miscareId: item.id })}><Eye size={16} aria-hidden="true" /></IconAction>,
          ],
        }))} />
      <div className="stock-centre-table-footer"><Pagination resize base={movementPath} state={state}
        page={{ ...page, total: page.offset === 0 && !page.hasMore ? page.items.length : undefined }} /></div>
    </section> : <UnavailableLocation requested={missing} />}
    {movementId && <TaxonomyDrawer title="Detaliile mișcării de stoc" returnTo={returnTo}>
      {!detail ? <Feedback title="Mișcare indisponibilă în depozitul selectat" /> :
        "error" in detail ? <ApiFailure error={detail.error} retry={inventoryHref(movementPath, { ...state, miscareId: movementId })} /> :
          <ValueList fields={[
            ["ID mișcare", detail.id], ["Depozit", warehouse?.name], ["Produs", detail.product], ["SKU", detail.sku],
            ["Variație", (detail.delta > 0 ? "+" : "") + detail.delta], ["Sold anterior", units(detail.physicalBefore)],
            ["Sold după mișcare", units(detail.physicalAfter)], ["Motiv", detail.reason], ["Operator", detail.operator],
            ["Înregistrată la", dateTime(detail.recordedAt)],
          ]} />}
    </TaxonomyDrawer>}
  </div>;
}

type RowProps = {
  api: RegisterProps["api"]; warehouse: Location; variant?: string; state: InventoryQuery;
  catalogue: ReturnType<typeof inventoryCatalogue>;
};

async function Inspection({ api, warehouse, variant, sku, state, catalogue, canAdjust }: RowProps & {
  variant: string; sku?: string; canAdjust: boolean;
}) {
  const close = inventoryHref(stockPath, state);
  if (!sku) return <TaxonomyDrawer title="Detalii stoc SKU" returnTo={close}><Feedback title="Referință de stoc indisponibilă" /></TaxonomyDrawer>;
  const result = await api.get("/v1/staff/inventory/{locationId}/stock", {
    params: { locationId: warehouse.id }, query: { q: sku.slice(0, 120), limit: 100, offset: 0 },
  }).catch((error: unknown) => ({ error }));
  if ("error" in result) return <TaxonomyDrawer title="Detalii stoc SKU" returnTo={close}><ApiFailure error={result.error} retry={close} /></TaxonomyDrawer>;
  const item = result.items.find(item => item.variantId === variant);
  if (!item) return <TaxonomyDrawer title="Detalii stoc SKU" returnTo={close}><Feedback title="Poziția de stoc este indisponibilă" /></TaxonomyDrawer>;
  const metadata = await catalogue.resolve(variant, item.sku, item.product);
  const adjustment = canAdjust ? inventoryHref(stockPath + "/ajustare", { ...state, variant }) : undefined;
  if (metadata?.data?.inventory) return <StockInspector product={metadata.product} data={metadata.data}
    inventory={metadata.data.inventory} variant={metadata.variant} site={site} location={warehouse.id} returnTo={close} adjustHref={adjustment} />;
  return <TaxonomyDrawer title="Detalii stoc SKU" returnTo={close}>
    <StockIdentity item={item} metadata={metadata} site={site} />
    <ValueList fields={[["Depozit", warehouse.name], ["SKU", item.sku], ["EAN / GTIN", "EAN necunoscut"], ["Stoc fizic", units(item.physicalQuantity)], ["Rezervat", units(item.reservedQuantity)], ["Disponibil în depozit", units(item.availableQuantity)]]} />
    <ActionLink href={inventoryHref(movementPath, { location: warehouse.id, variant, q: item.sku })}>Vezi istoricul variantei</ActionLink>
    {adjustment && <ActionLink href={adjustment}>Ajustează stocul</ActionLink>}
  </TaxonomyDrawer>;
}

async function Adjustment({ api, warehouse, variant, state, catalogue }: RowProps) {
  const close = inventoryHref(stockPath, state);
  if (!variant) return <TaxonomyDrawer title="Ajustează stocul" returnTo={close}>
    <form className="stock-centre-choose-variant" action={stockPath + "/ajustare"}>
      {Object.entries(state).map(([key, value]) => value && <input type="hidden" name={key} value={value} key={key} />)}
      <p className="taxonomy-soft">Depozit · {warehouse.name}</p>
      <CataloguePicker kind="sku" name="variant" label="Variantă produs" />
      <button type="submit" className="action-button">Continuă</button>
    </form>
  </TaxonomyDrawer>;
  const locationId = warehouse.id;
  const load = async () => {
    const options = await api.get("/v1/staff/catalogue-options/skus", { query: { q: variant } });
    const option = options.items.find(item => item.id === variant);
    if (!option) return undefined;
    const [sku] = option.label.split(" · ", 1);
    const product = await catalogue.resolve(variant, sku);
    if (product?.data?.inventory?.locations.some(item => item.id === locationId && item.capabilities.includes("warehouse"))) {
      const balance = product.data.inventory.balances.find(item => item.variantId === variant && item.locationId === locationId);
      return { sku, product, label: option.label, balance };
    }
    const { items: [last] } = await api.get("/v1/staff/inventory/{locationId}/movements", {
      params: { locationId }, query: { variantId: variant, offset: 0, limit: 1 },
    });
    const stock = await api.get("/v1/staff/inventory/{locationId}/stock", {
      params: { locationId }, query: { q: sku.slice(0, 120), offset: 0, limit: 100 },
    });
    const row = stock.items.find(item => item.variantId === variant);
    if (!row && (last || stock.hasMore)) return undefined;
    const balance = row ? { locationId, quantity: row.physicalQuantity, lastMovementId: last?.id ?? null } : undefined;
    return { sku, product, label: option.label, balance };
  };
  const result = await load().catch((error: unknown) => ({ error }));
  if (!result || "error" in result) return <TaxonomyDrawer title="Ajustează stocul" returnTo={close}>
    {result ? <ApiFailure error={result.error} retry={close} /> : <Feedback title="Soldul nu a putut fi verificat">Alege din nou varianta și verifică depozitul.</Feedback>}
  </TaxonomyDrawer>;
  const { sku, product, balance, label } = result;
  return <StockAdjustment variantId={variant} balance={balance} location={warehouse} returnTo={close}
    identity={<><StockIdentity item={{ product: product?.product.name ?? label, sku }} metadata={product} site={site} />
      <p className="taxonomy-soft">{sku} · EAN necunoscut</p></>} />;
}
