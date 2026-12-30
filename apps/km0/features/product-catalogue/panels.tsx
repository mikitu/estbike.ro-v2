import Link from "next/link";
import { Barcode, Box, ChartNoAxesCombined, CheckCircle2, ClipboardList, File, ImageOff, Layers, ListChecks, PackagePlus, RefreshCw, Tag, TriangleAlert, Zap } from "lucide-react";
import { ActionLink } from "../../components/actions";
import { DataTable, Feedback, SummaryCard, ValueList } from "../../components/management";
import { dateTime } from "../../lib/presentation";
import { productWorkspaceHref } from "../product-workspace/navigation";
import type { operations } from "../../../../packages/contracts/api";
import type { CatalogueMetrics, ProductRowData } from "./contracts";
import { catalogueHref, issues, type CatalogueQuery, type CatalogueView } from "./model";

export const catalogueTabs: Record<CatalogueView, string> = {
  produse: "Produse", variante: "Variante", completitudine: "Completitudine",
  smartbill: "Sincronizare SmartBill", operatiuni: "Operațiuni în masă", rapoarte: "Rapoarte",
};
const icons = { produse: Box, variante: Layers, completitudine: ListChecks, smartbill: RefreshCw, operatiuni: ClipboardList, rapoarte: ChartNoAxesCombined };
const fmt = new Intl.NumberFormat("ro-RO");

export function CatalogueTabs({ active, limit }: { active: CatalogueView; limit?: string }) {
  return <nav className="taxonomy-tabs catalogue-tabs" aria-label="Spații de lucru catalog">
    {(Object.keys(catalogueTabs) as CatalogueView[]).map(view => {
      const Icon = icons[view];
      return <Link key={view} aria-current={view === active ? "page" : undefined} href={catalogueHref({ view: view === "produse" ? undefined : view, limit })}>
        <Icon size={17} aria-hidden="true" />{catalogueTabs[view]}
      </Link>;
    })}
  </nav>;
}

export function CatalogueSummary({ metrics }: { metrics?: CatalogueMetrics }) {
  const visible = metrics?.visible;
  const cards = [
    { label: "Total produse", value: visible?.products, Icon: Box, href: catalogueHref({ limit: 25 }) },
    { label: "Publicate", value: visible?.published, Icon: CheckCircle2, href: catalogueHref({ status: "published", scope: "all" }) },
    { label: "Ciorne", value: visible?.drafts, Icon: File, href: catalogueHref({ status: "draft", scope: "all" }) },
    { label: "Variante comerciale", value: visible?.variants, Icon: Layers, href: catalogueHref({ view: "variante" }) },
    { label: "Variante fără GTIN", value: visible?.withoutGtin, Icon: Barcode, href: catalogueHref({ view: "variante", gtin: "missing" }) },
  ];
  return <section aria-label="Rezumat catalog" className="catalogue-summary">
    {metrics && metrics.demoProducts > 0 && <p className="taxonomy-soft">
      <Link href={catalogueHref({ scope: "operational" })}>{fmt.format(metrics.products)} {metrics.products === 1 ? "produs operațional" : "produse operaționale"}</Link>
      {" · "}<Link href={catalogueHref({ scope: "demo" })}>{fmt.format(metrics.demoProducts)} {metrics.demoProducts === 1 ? "produs demonstrativ" : "produse demonstrative"}</Link>
    </p>}
    <div className="catalogue-summary-grid">{cards.map(({ label, value, Icon, href }) => <SummaryCard key={label} label={label}
      icon={<Icon size={19} aria-hidden="true" />} value={value === undefined ? <small className="catalogue-unavailable">Indisponibil</small> :
        <Link href={href} aria-label={label + ", " + fmt.format(value)}>{fmt.format(value)}</Link>} />)}</div>
  </section>;
}

export function CatalogueSupport({ metrics, canImport, canPrice, canPromotions }: {
  metrics?: CatalogueMetrics; canImport: boolean; canPrice: boolean; canPromotions: boolean;
}) {
  return <div className="catalogue-support">
    <section className="table-card catalogue-section">
      <h2><ListChecks size={17} aria-hidden="true" />Completitudinea catalogului</h2>
      <p className="taxonomy-soft">Verificări de bază pentru fotografie, descriere și SKU. Scorul pe categorie necesită reguli obligatorii de taxonomie.</p>
      <ActionLink href={catalogueHref({ view: "completitudine" })}>Deschide verificările</ActionLink>
    </section>
    <section className="table-card catalogue-section">
      <h2><TriangleAlert size={17} aria-hidden="true" />Produse care necesită atenție</h2>
      <ul className="catalogue-attention">
        {[
          ["Variante fără GTIN", metrics?.withoutGtin, catalogueHref({ view: "variante", gtin: "missing", scope: "operational" }), Barcode],
          ["Produse fără fotografie", metrics?.withoutPhoto, catalogueHref({ view: "completitudine", issue: "missing-photo", scope: "operational" }), ImageOff],
          ["Produse fără SKU", metrics?.withoutSku, catalogueHref({ view: "completitudine", issue: "missing-sku", scope: "operational" }), Layers],
        ].map(([label, count, href, Icon]) => {
          const IssueIcon = Icon as typeof Barcode;
          return <li key={String(label)}><Link href={String(href)}><IssueIcon size={15} aria-hidden="true" />{label as string}
            <span className="taxonomy-chip">{typeof count === "number" ? fmt.format(count) : "—"}</span></Link></li>;
        })}
      </ul>
    </section>
    <section className="table-card catalogue-section">
      <h2><Zap size={17} aria-hidden="true" />Acțiuni rapide</h2>
      <div className="catalogue-quick">
        {canImport && <ActionLink href="/operatiuni/importuri"><PackagePlus size={16} aria-hidden="true" />Import catalog</ActionLink>}
        {canPrice && <ActionLink href="/operatiuni/preturi"><Tag size={16} aria-hidden="true" />Gestionează prețuri</ActionLink>}
        {canPromotions && <ActionLink href="/operatiuni/promotii"><Tag size={16} aria-hidden="true" />Promoții și campanii</ActionLink>}
        <ActionLink href={catalogueHref({ view: "completitudine" })}><ListChecks size={16} aria-hidden="true" />Verifică completitudinea</ActionLink>
      </div>
    </section>
  </div>;
}

const issueTab = { "missing-photo": "media", "missing-description": "general", "missing-sku": "sku" } as const;

export function QualityTable({ rows, footer }: { rows: ProductRowData[]; footer: React.ReactNode }) {
  return <section className="table-card catalogue-section catalogue-table">
    <header><h2>Verificări de catalog</h2><p className="taxonomy-soft">Alege o verificare în filtre pentru lista de produse care necesită completări.</p></header>
    <DataTable label="Verificări de catalog" columns={["Produs", "Categorie", "Marcă", "Informații de completat", "Condiție de publicare"]}
      emptyCell={<p className="catalogue-empty">Niciun produs nu corespunde selecției.</p>} rows={rows.map(item => ({
        key: item.id, cells: [
          <Link key="name" href={productWorkspaceHref(item.id, "general")}>{item.name}</Link>, item.category, item.brand ?? "—",
          item.issues.length ? <ul key="issues" className="catalogue-issue-list">{item.issues.map(issue => <li key={issue}>
            <Link href={productWorkspaceHref(item.id, issueTab[issue])}>{issues[issue]}</Link></li>)}</ul> : "Verificări de bază îndeplinite",
          <Link key="ready" href={productWorkspaceHref(item.id, "publicare")}>{item.skuCount ? "Condiție SKU îndeplinită" : "Necesită SKU"}</Link>,
        ],
      }))} />
    <footer>{footer}</footer>
  </section>;
}

type BulkRow = operations["catalogueBulkHistory"]["responses"][200]["content"]["application/json"]["items"][number];
export function BulkHistory({ allowed, rows, footer }: { allowed: boolean; rows?: BulkRow[]; footer?: React.ReactNode }) {
  if (!allowed) return <Feedback title="Acces restricționat">Istoricul operațiunilor în masă este disponibil operatorilor autorizați.</Feedback>;
  const labels: Record<string, string> = { convertDemo: "Conversie demo în produse reale", category: "Schimbare categorie", brand: "Schimbare marcă", universes: "Modificare universuri", publish: "Publicare", unpublish: "Retragere" };
  return <section className="table-card catalogue-section catalogue-table">
    <h2>Operațiunile mele</h2>
    <DataTable label="Istoric operațiuni în masă" columns={["Operațiune", "Operator", "Executată", "Produse", "Referință"]}
      emptyCell={<p className="catalogue-empty">Selectează produse în catalog pentru a iniția o operațiune.</p>}
      rows={(rows ?? []).map(item => ({ key: item.id, cells: [labels[item.operation] ?? item.operation, item.actor,
        dateTime(item.createdAt), item.count, <code key="ref">{item.id}</code>] }))} />
    <footer>{footer}<ActionLink href={catalogueHref({ limit: 25 })}>Vezi produsele</ActionLink></footer>
  </section>;
}

export function CatalogueReports({ metrics, state }: { metrics?: CatalogueMetrics; state: CatalogueQuery }) {
  return <section className="table-card catalogue-section">
    <h2>Raport operațional de catalog</h2>
    {metrics ? <ValueList fields={[
      ["Produse operaționale", fmt.format(metrics.products)], ["Publicate", fmt.format(metrics.published)],
      ["Ciorne", fmt.format(metrics.drafts)], ["Retrase", fmt.format(metrics.withdrawn)],
      ["Variante comerciale", fmt.format(metrics.variants)], ["Variante cu GTIN", fmt.format(metrics.variants - metrics.withoutGtin)],
      ["Produse demonstrative", fmt.format(metrics.demoProducts)],
    ]} /> : <p className="taxonomy-soft">Agregatele de catalog sunt indisponibile.</p>}
    <ActionLink href={catalogueHref({ limit: state.limit })}>Vezi produsele</ActionLink>
  </section>;
}
