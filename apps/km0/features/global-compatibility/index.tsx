import Link from "next/link";
import { ArrowUpRight, CarFront, ClipboardCheck, FileUp, History, Link2, Plus, Search } from "lucide-react";
import { ApiFailure, DataTable, Pagination } from "../../components/management";
import { searchParams, type RegisterQuery } from "../../components/register";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { dateTime, reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { Compatibility as LegacyCompatibility } from "../supply";
import { FitmentStatus } from "../product-workspace/compatibility-drawers";
import { readDirectory, readEntry, readFitment, readSelected } from "./catalogue";
import { VehicleExplorer } from "./explorer";
import { centreUrl, ProductNavigator, SelectedHeading, workspacePath } from "./navigation";
import { CentreRules } from "./rules";
import "../catalogue-taxonomy/taxonomy.css";
import "./centre.css";

const tabs = [
  { id: undefined, label: "Reguli de compatibilitate", icon: Link2 },
  { id: "vehicule", label: "Explorer vehicule", icon: CarFront },
  { id: "verificari", label: "Verificări și conflicte", icon: ClipboardCheck },
  { id: "importuri", label: "Importuri", icon: FileUp },
] as const;
type View = (typeof tabs)[number]["id"];

export function CompatibilityHeading() {
  return <>
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Catalog și stocuri / Compatibilitate</nav>
    <h1 className="taxonomy-title"><span className="taxonomy-icon"><Link2 size={28} aria-hidden="true" /></span>Compatibilitate</h1>
  </>;
}

export async function GlobalCompatibility({ api, principal, path, id, query }: {
  api: Km0Api; principal: Principal; path: string; id?: string; query: RegisterQuery;
}) {
  const canReadProducts = hasAllPermissions(principal, ["products.read"]);
  const canConfigure = hasAllPermissions(principal, ["products.manage", "compatibility.review"]);
  const view: View = tabs.find(item => item.id === query.view)?.id;
  const verification = view === "verificari";
  const isLegacyForm = id === "nou" && (Boolean(query.variant) || !canReadProducts);
  const wizard = !view && !isLegacyForm && (query.nou === "1" || id === "nou");
  const productId = reference(query.productId ?? (id !== "nou" ? id : undefined));
  const productSearch = { q: query.q, offset: query.offset, categoryId: reference(query.categoryId), brandId: reference(query.brandId), status: query.status };
  const navState = { ...productSearch, productId };
  const site = (process.env.ESTBIKE_SITE_BASE_URL ?? "http://127.0.0.1:3002").replace(/\/$/, "");
  return <div className="taxonomy global-fitment">
    <CompatibilityHeading />
    <div className="centre-intro">
      <p className="taxonomy-intro">Gestionează regulile de compatibilitate dintre produse, variante și vehicule.</p>
      {canReadProducts && <Link className="taxonomy-action action-button" prefetch={false} scroll={false}
        href={centreUrl({ ...navState, nou: "1" })}><Plus size={16} aria-hidden="true" />Regulă nouă</Link>}
    </div>
    <nav className="taxonomy-tabs" aria-label="Centrul de compatibilitate">
      {tabs.map(({ id, label, icon: Icon }) => <Link key={label} href={centreUrl(id === "vehicule" || id === "importuri" ? { view: id } : {
        ...navState, view: id,
      })} aria-current={view === id ? "page" : undefined} prefetch={false}>
        <Icon size={17} aria-hidden="true" />{label}
      </Link>)}
    </nav>
    {query.regulaSalvata === "1" && <p className="notice centre-feedback" role="status">Regula de compatibilitate a fost salvată.</p>}
    {query.salvat === "1" && <p className="notice centre-feedback" role="status">Evaluarea a fost salvată.</p>}
    <div className="operation-stack centre-workspace">
      {isLegacyForm && await LegacyCompatibility({ api, principal, path, id, query })}
      {!isLegacyForm && view === "vehicule" && await VehicleExplorer({ api, query, canReadProducts, site })}
      {!isLegacyForm && view === "importuri" && <ImportWorkspace principal={principal} />}
      {!isLegacyForm && verification && <div className="table-card taxonomy-table-card">
        <header className="taxonomy-section-head">
          <div><h2>Verificări și conflicte</h2><p>Consultă asocierile în așteptare și regulile istorice cu verdict necunoscut pentru produsul selectat.</p></div>
          <Link className="taxonomy-action" href={centreUrl({ ...navState, view, istoric: query.istoric ? undefined : "1" })}>
            <History size={16} aria-hidden="true" />{query.istoric ? "Înapoi la verificări" : "Istoric evaluări SKU"}
          </Link>
        </header>
        <p className="taxonomy-soft">Solicitările clienților, atribuirea și registrul conflictelor nu sunt furnizate de API.</p>
      </div>}
      {!isLegacyForm && ((!view || verification) && (query.istoric && verification || !canReadProducts)) &&
        await LegacyHistory({ api, query })}
      {!isLegacyForm && (!view || verification) && canReadProducts && !(query.istoric && verification) &&
        await GlobalRulesWorkspace({ api, query, productId, site, verification, wizard, canConfigure })}
    </div>
  </div>;
}

async function GlobalRulesWorkspace({ api, query, productId, site, verification, wizard, canConfigure }: {
  api: Km0Api; query: RegisterQuery; productId?: string; site: string; verification: boolean; wizard: boolean; canConfigure: boolean;
}) {
  const directory = await readDirectory(api, query);
  const entries = await Promise.all(directory.page.items.map(item => readEntry(api, item, item.id === productId, verification)));
  const state = { view: verification ? "verificari" : undefined, productId, nou: wizard ? "1" : undefined };
  const returnState = { ...state, ...directory.filters, nou: undefined, offset: directory.page.offset ? String(directory.page.offset) : undefined };
  const entry = entries.find(item => item.product.id === productId);
  return <div className="taxonomy-layout centre-layout">
    <ProductNavigator directory={directory} entries={entries} state={state} selected={productId} site={site} />
    <div className="taxonomy-detail">
      {productId ? await ScopedRules({ api, productId, entry, verification, site, wizard, canConfigure, returnTo: centreUrl(returnState) })
        : <section className="table-card taxonomy-table-card centre-empty">
          <span className="taxonomy-icon"><Link2 size={22} aria-hidden="true" /></span>
          <h2>{wizard ? "Alege produsul pentru regula nouă" : "Alege un produs"}</h2>
          <p>{wizard ? "Caută produsul după denumire, cod sau SKU și selectează-l din listă." :
            verification ? "Selectează produsul pentru a consulta regulile care necesită verificare." :
            "Clasificarea, regulile și dovezile apar după ce selectezi un produs din catalog."}</p>
          {wizard && <Link href={centreUrl(returnState)} className="taxonomy-action" scroll={false}>Anulează</Link>}
        </section>}
    </div>
  </div>;
}

async function ScopedRules({ api, productId, entry, verification, site, wizard, canConfigure, returnTo }: {
  api: Km0Api; productId: string; entry?: Awaited<ReturnType<typeof readEntry>>; verification: boolean; site: string;
  wizard: boolean; canConfigure: boolean; returnTo: string;
}) {
  const result = await Promise.all([
    readSelected(api, productId, entry),
    entry?.fitment ?? readFitment(api, productId, { limit: 10, ...(verification ? { needsReview: "true" } : {}) }).catch(() => undefined),
  ]).then(([data, fitment]) => ({ ...data, fitment }), (error: unknown) => ({ error }));
  if ("error" in result) return <ApiFailure error={result.error} retry={centreUrl({ view: verification ? "verificari" : undefined, productId })} />;
  const { product, image, fitment } = result;
  return <>
    <SelectedHeading product={product} image={image} site={site} fitment={fitment} />
    <CentreRules key={[product.id, verification, wizard].join("/")} product={product} fitment={fitment}
      canConfigure={canConfigure} verification={verification} startRule={wizard} returnTo={returnTo} />
  </>;
}

async function LegacyHistory({ api, query }: { api: Km0Api; query: RegisterQuery }) {
  const filter = searchParams({ offset: query.offset, q: query.istoricQ });
  const page = await api.get("/v1/staff/compatibility", { query: filter });
  return <section className="table-card taxonomy-table-card">
    <header className="taxonomy-section-head"><div><h2>Istoric evaluări SKU</h2>
      <p>Revizii pe variante SKU din registrul existent. Lista nu reprezintă regulile active sau conflictele.</p></div></header>
    <form className="taxonomy-filters" aria-label="Caută în istoricul evaluărilor" action={workspacePath}>
      <input type="hidden" name="view" value="verificari" /><input type="hidden" name="istoric" value="1" />
      {query.productId && <input type="hidden" name="productId" value={query.productId} />}
      <label className="taxonomy-search"><Search size={16} aria-hidden="true" /><input type="search" name="istoricQ" defaultValue={filter.q}
        aria-label="Caută în istoricul evaluărilor" placeholder="Caută produs, SKU sau vehicul…" maxLength={120} /></label>
      <button className="taxonomy-action" type="submit">Caută</button>
    </form>
    <DataTable label="Istoric evaluări SKU" columns={["Produs / SKU", "Vehicul", "Verdict consemnat", "Dovadă", "Înregistrat"]}
      emptyCell={<div className="taxonomy-empty">{filter.q ? "Nicio evaluare pentru căutarea aleasă." : "Nicio evaluare SKU înregistrată."}</div>}
      rows={page.items.map(item => ({
        key: item.id, cells: [<span key="name">{item.product}<small className="centre-code">{item.sku}</small></span>,
          item.vehicle, <FitmentStatus key="verdict" rule={item} />, item.evidence, dateTime(item.reviewedAt)],
      }))} />
    <Pagination base={workspacePath} state={{ view: "verificari", istoric: "1", istoricQ: filter.q, productId: query.productId }} page={page} />
  </section>;
}

function ImportWorkspace({ principal }: { principal: Principal }) {
  const canReadImports = hasAllPermissions(principal, ["imports.read", "pricing.cost.read"]);
  return <section className="table-card taxonomy-table-card centre-empty">
    <span className="taxonomy-icon"><FileUp size={22} aria-hidden="true" /></span>
    <h2>Importuri de compatibilitate</h2>
    <p>API-ul nu expune loturi de compatibilitate pentru validarea, revizuirea și aprobarea regulilor.</p>
    {canReadImports && <Link href="/operatiuni/importuri" className="taxonomy-action">
      Deschide importurile de catalog <ArrowUpRight size={15} aria-hidden="true" />
    </Link>}
  </section>;
}
