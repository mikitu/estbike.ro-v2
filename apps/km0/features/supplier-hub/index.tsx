import Link from "next/link";
import { Building2, Pencil, Plus, Upload } from "lucide-react";
import { searchParams, type RegisterQuery } from "../../components/register";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { grants } from "../../lib/operations";
import { reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { SupplierEditor } from "./edit";
import { preferredIntegration, supplierTabs, supplierUrl } from "./model";
import { SupplierNavigator } from "./navigator";
import {
  SupplierCatalogue, SupplierCommercial, SupplierDocuments, SupplierImportDrawer, SupplierMappings, SupplierOverview, SupplierSources,
} from "./panels";
import "../catalogue-taxonomy/taxonomy.css";
import "./supplier-hub.css";

export function SupplierHeading() {
  return <>
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Catalog și stocuri / Furnizori</nav>
    <h1 className="taxonomy-title"><span className="taxonomy-icon"><Building2 size={29} aria-hidden="true" /></span>Furnizori</h1>
  </>;
}

export async function SupplierHub({ api, principal, id, query }: {
  api: Km0Api; principal: Principal; id?: string; query: RegisterQuery;
}) {
  const filters = searchParams(query);
  const page = await api.get("/v1/staff/suppliers", { query: filters });
  const create = id === "nou" || query.nou === "1";
  const requested = (id && id !== "nou" ? id : undefined) ?? query.supplierId;
  const supplierId = reference(requested);
  const item = supplierId ? page.items.find(row => row.id === supplierId) ??
    (await api.get("/v1/staff/suppliers", { query: { q: supplierId, limit: 1 } })).items.find(row => row.id === supplierId)
    : requested ? undefined : page.items[0];
  const view = supplierTabs.find(item => item.key === query.view)?.key ?? "general";
  const edit = !create && Boolean(item && (query.edit === "1" || id === item.id));
  const canManage = hasAllPermissions(principal, grants.supplier);
  const canReadImports = hasAllPermissions(principal, ["imports.read", "pricing.cost.read"]);
  const canStage = Boolean(item?.sourceId) && hasAllPermissions(principal, grants.stageImport);
  const browse = { q: filters.q, offset: page.offset ? String(page.offset) : undefined };
  const state = { ...browse, supplierId: item?.id, view };
  const panel = item && { item, principal, state, canReadImports, canStage };
  const openImport = !create && !edit && canStage && query.import === "1";
  return <div className="taxonomy supplier-hub">
    <SupplierHeading />
    <div className="supplier-intro"><p className="taxonomy-intro">Gestionează furnizorii, sursele de catalog și integrările comerciale.</p>
      {canManage && <Link className="taxonomy-action action-button" href={supplierUrl({ ...state, nou: "1" })} scroll={false} prefetch={false}>
        <Plus size={16} aria-hidden="true" />Furnizor nou</Link>}
    </div>
    {query.salvat === "1" && <p className="notice" role="status">Furnizorul a fost salvat.</p>}
    {query.lotSalvat === "1" && <p className="notice" role="status">Lotul a fost înregistrat pentru revizuire.</p>}
    <div className="taxonomy-layout">
      <SupplierNavigator page={page} q={filters.q} selected={item?.id} state={{ view }} />
      <div className="taxonomy-detail">
        {!panel ? <section className="table-card taxonomy-table-card supplier-empty">
          <span className="taxonomy-icon"><Building2 size={22} aria-hidden="true" /></span>
          <h2>{requested ? "Furnizor indisponibil" : filters.q ? "Nicio potrivire" : "Niciun furnizor înregistrat"}</h2>
          <p>{requested ? "Alege un furnizor din director." : filters.q ? "Caută după alt nume sau cod." :
            "Adaugă primul furnizor pentru a începe configurarea sursei de catalog."}</p>
          {!requested && !filters.q && canManage && <Link className="taxonomy-action" href={supplierUrl({ ...state, nou: "1" })} scroll={false}>Adaugă furnizor</Link>}
        </section> : <>
          <section className="table-card taxonomy-category">
            <header className="taxonomy-section-head">
              <div className="taxonomy-heading"><span className="taxonomy-icon"><Building2 size={23} aria-hidden="true" /></span>
                <div><h2>{panel.item.name}</h2><p>{panel.item.code} · {preferredIntegration(panel.item.profile.integration)}</p></div>
              </div>
              <div className="taxonomy-tools">
                {canManage && <Link className="taxonomy-action" href={supplierUrl({ ...state, edit: "1" })} scroll={false} prefetch={false}>
                  <Pencil size={15} aria-hidden="true" />Editează</Link>}
                {canStage && <Link className="taxonomy-action action-button" href={supplierUrl({ ...state, import: "1" })} scroll={false} prefetch={false}>
                  <Upload size={15} aria-hidden="true" />Importă catalog</Link>}
              </div>
            </header>
          </section>
          <nav className="taxonomy-subtabs supplier-tabs" aria-label="Secțiunile furnizorului">
            {supplierTabs.map(tab => <Link key={tab.key} href={supplierUrl({ ...state, view: tab.key })} prefetch={false} scroll={false}
              aria-current={view === tab.key ? "page" : undefined}>{tab.title}</Link>)}
          </nav>
          {view === "general" && <SupplierOverview {...panel} />}
          {view === "surse" && <SupplierSources {...panel} panel={create || edit || openImport ? undefined : query.sursa} />}
          {view === "catalog" && await SupplierCatalogue({ ...panel, api, chosen: create || edit || openImport ? undefined : query.lot })}
          {view === "mapari" && <SupplierMappings {...panel} selected={query.tip} />}
          {view === "comercial" && <SupplierCommercial {...panel} />}
          {view === "sincronizari" && await SupplierCatalogue({ ...panel, api, history: true })}
          {view === "documente" && <SupplierDocuments {...panel} />}
        </>}
      </div>
    </div>
    {(create || edit) && canManage && <SupplierEditor item={edit ? item : undefined} principal={principal} returnTo={supplierUrl(state)} view={view} />}
    {openImport && item && <SupplierImportDrawer item={item} principal={principal} returnTo={supplierUrl(state)} />}
  </div>;
}
