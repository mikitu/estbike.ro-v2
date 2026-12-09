"use client";

import Link from "next/link";
import { Suspense, use, type ReactNode } from "react";
import {
  ArrowUpRight, Boxes, ChartNoAxesCombined, Check, ChevronRight, CircleAlert, CircleHelp, Globe,
  History, ImageIcon, LayoutGrid, MessageCircle, Package, Pencil, Send, Tag, Zap,
  type LucideIcon,
} from "lucide-react";
import type { Principal } from "../../lib/access";
import { canOpenProductWorkspace, productWorkspace, productWorkspaceHref, type Tab } from "./navigation";
import { OverviewGallery } from "./overview-gallery";
import { configuredProductSections, overviewInventory, overviewPrices, type OverviewCompatibility } from "./command-data";
import { priceLabel } from "./pricing-data";
import { units } from "./inventory-data";
import { publicationLabels } from "./publication";
import { modes } from "./compatibility-drawers";
import { auditDate } from "./audit-event-details";
import { universes, type Product, type Workspace } from "./types";
import "./command-centre.css";

type Props = {
  product: Product;
  data: Workspace;
  site: string;
  principal: Principal;
  compatibility?: Promise<OverviewCompatibility>;
  edit: () => void;
  publish?: () => void;
  locked: boolean;
};

const metrics: { tab: Tab; icon: LucideIcon; label?: string }[] = [
  { tab: "sku", icon: Package }, { tab: "asociate", icon: Tag }, { tab: "media", icon: ImageIcon },
  { tab: "recenzii", icon: MessageCircle }, { tab: "istoric", icon: History, label: "Evenimente în istoric" },
];

export function ProductCommandCentre({ product, data, site, principal, compatibility, edit, publish, locked }: Props) {
  const permits = (tab: Tab) => canOpenProductWorkspace(principal, tab);
  const publication = data.publication?.status ?? (product.publishedAt ? "published" : "draft");
  return <div className="command-centre">
    <section className="pim-card command-intro">
      <span className="command-icon"><LayoutGrid size={25} /></span>
      <div><h2>Prezentare generală — Product Command Centre</h2>
        <p>Sinteza produsului, de la informațiile de catalog și stoc la publicare și acțiuni rapide.</p></div>
    </section>
    <div className="command-main">
      <OverviewGallery product={product} data={data} site={site} />
      <ProductIdentity product={product} data={data} site={site} status={publicationLabels[publication]} />
      <ProductCompleteness product={product} data={data} principal={principal} compatibility={compatibility} />
    </div>
    <section className="command-metrics" aria-label="Numerele produsului">
      {metrics.filter(({ tab }) => permits(tab)).map(({ tab, icon: Icon, label }) => {
        const workspace = productWorkspace(tab);
        const count = workspace.count?.(product, data);
        return <Link className="pim-card command-metric" href={productWorkspaceHref(product.id, tab)} key={tab}>
          <span className="command-icon"><Icon size={21} /></span>
          <span><strong>{tab === "istoric" && count !== undefined && count >= 100 ? count + "+" : count ?? "—"}</strong>
            <span>{label ?? workspace.label}</span></span>
        </Link>;
      })}
    </section>
    <div className="command-operations">
      <ProductCommercial product={product} pricing={permits("preturi") ? data.pricing : null} allowed={permits("preturi")} />
      <ProductInventory product={product} inventory={permits("stocuri") ? data.inventory : null} allowed={permits("stocuri")} />
      <ProductVisibility product={product} data={data} canViewHistory={permits("istoric")} />
    </div>
    <div className="command-bottom">
      <section className="pim-card command-performance">
        <PanelHeading icon={ChartNoAxesCombined}>Performanță</PanelHeading>
        <dl className="command-performance-metrics">
          {["Vizualizări produs", "Adăugări în coș", "Comenzi", "Valoare vânzări"].map(label =>
            <div key={label}><dt>{label}</dt><dd>—</dd></div>)}
        </dl>
        <p className="command-note"><CircleHelp size={15} aria-hidden="true" /> Datele de performanță nu sunt disponibile.</p>
      </section>
      <section className="pim-card command-quick">
        <PanelHeading icon={Zap}>Acțiuni rapide</PanelHeading>
        <div className="command-quick-actions">
          {principal.permissions.includes("products.manage") && <button type="button" onClick={edit}><Pencil size={18} /> Editează informațiile</button>}
          {permits("preturi") && <Link href={productWorkspaceHref(product.id, "preturi")}><Tag size={18} /> Gestionează prețurile</Link>}
          {permits("stocuri") && <Link href={productWorkspaceHref(product.id, "stocuri")}><Boxes size={18} /> Gestionează stocul</Link>}
          {publish && publication !== "published" && !data.publication?.blocker
            ? <button type="button" onClick={publish} disabled={locked}><Send size={18} /> Publică produsul</button>
            : <Link href={productWorkspaceHref(product.id, "publicare")}><Globe size={18} />
                {publish && data.publication?.blocker ? "Vezi condiția de publicare" : "Vezi starea publicării"}</Link>}
        </div>
      </section>
    </div>
  </div>;
}

function PanelHeading({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <h2 className="command-heading"><span className="command-icon"><Icon size={17} /></span>{children}</h2>;
}

function Facts({ values }: { values: readonly (readonly [string, ReactNode])[] }) {
  return <dl className="command-facts">{values.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl>;
}

function SubtleStatus({ children, tone }: { children: ReactNode; tone?: "positive" | "attention" }) {
  return <span className="command-status" data-tone={tone}>{children}</span>;
}

function ProductIdentity({ product, data, status, site }: {
  product: Product; data: Workspace; status: string; site: string;
}) {
  const fields: [string, ReactNode][] = [
    ["Cod produs", product.sku],
    ["Marcă", product.brandName],
    ["Categorie", product.categoryName],
  ];
  if (data.subcategory) fields.push(["Subcategorie", data.subcategory]);
  fields.push(
    ["Universuri", product.storefront.universeIds.map(key => universes[key]).join(", ") || null],
    ["Slug (URL)", data.preview
      ? <a href={site + "/produse/" + encodeURIComponent(product.slug)} target="_blank" rel="noreferrer" title="Previzualizare locală">
          {product.slug} <ArrowUpRight size={13} aria-hidden="true" /></a> : product.slug],
    ["Status", <SubtleStatus key="status" tone={product.publishedAt ? "positive" : undefined}>{status}</SubtleStatus>],
    ["Tip date", product.isDemo ? <SubtleStatus key="demo">Date demonstrative</SubtleStatus> : "Catalog canonic"],
  );
  return <section className="pim-card command-identity">
    <h2>Sinteză produs</h2>
    <Facts values={fields} />
    <details className="command-description">
      <summary>Descrierea produsului</summary>
      {data.shortDescription && <p>{data.shortDescription}</p>}
      {product.description && <p>{product.description}</p>}
      {!data.shortDescription && !product.description && <p>Descrierea este necompletată.</p>}
    </details>
  </section>;
}

type Status = { text: string; tone?: "positive" | "attention" };
function CheckItem({ productId, tab, status, label }: {
  productId: string; tab: Tab; status: Status; label?: string;
}) {
  const Icon = status.tone === "positive" ? Check : status.tone === "attention" ? CircleAlert : CircleHelp;
  return <li><Link href={productWorkspaceHref(productId, tab)}>
    <span><strong>{label ?? productWorkspace(tab).label}</strong><small>{status.text}</small></span>
    <Icon size={16} data-tone={status.tone} aria-hidden="true" />
  </Link></li>;
}

function CompatibilityCheck({ productId, summary }: { productId: string; summary: Promise<OverviewCompatibility> }) {
  const data = use(summary);
  const status: Status = "unavailable" in data ? { text: "Date indisponibile" }
    : data.mode === null ? { text: "Neconfigurată", tone: "attention" } : { text: modes[data.mode].title };
  return <CheckItem productId={productId} tab="compatibilitate" status={status} />;
}

function ProductCompleteness({ product, data, principal, compatibility }: {
  product: Product; data: Workspace; principal: Principal; compatibility?: Promise<OverviewCompatibility>;
}) {
  const configured = configuredProductSections(data, product.variants.length);
  const checks: { tab: Tab; label?: string; status: Status }[] = [
    { tab: "general", label: "Informații de bază", status: { text: product.sku && product.brandName ?
      "Cod, marcă și categorie" : "Verifică detaliile de catalog", tone: product.sku && product.brandName ? "positive" : "attention" } },
    { tab: "media", status: configured.photo ? { text: "Fotografie principală", tone: "positive" } : { text: "Fotografie principală lipsă", tone: "attention" } },
    { tab: "specificatii", status: data.specifications.length ? { text: `Specificații înregistrate · ${data.specifications.length}`, tone: "positive" } : { text: "Nicio specificație înregistrată" } },
    { tab: "sku", status: configured.skus ? { text: `SKU-uri înregistrate · ${product.variants.length}`, tone: "positive" } : { text: "Niciun SKU înregistrat", tone: "attention" } },
    { tab: "preturi", status: configured.price ? { text: "Prețuri înregistrate", tone: "positive" } : { text: data.pricing ? "Preț neînregistrat" : "Date indisponibile" } },
    { tab: "stocuri", status: data.inventory?.physical != null ? { text: "Solduri fizice înregistrate", tone: "positive" } : { text: "Sold fizic indisponibil" } },
    { tab: "asociate", status: { text: `Asocieri · ${data.related.length + data.complementary.length}` } },
    { tab: "publicare", status: { text: data.seo ? "Metadate SEO disponibile" : "Date SEO indisponibile" } },
    { tab: "recenzii", status: { text: `Exemple importate · ${data.reviews.length + data.questions.length}` } },
  ];
  return <section className="pim-card command-completeness">
    <header><h2>Completitudine produs</h2>
      <Link className="pim-button" href={productWorkspaceHref(product.id, "publicare")}>Verifică publicarea <ChevronRight size={14} /></Link></header>
    <p className="command-completeness-note">Scorul de completitudine este indisponibil. Mai jos sunt stările cunoscute ale secțiunilor.</p>
    <ul>
      {checks.filter(item => canOpenProductWorkspace(principal, item.tab)).map(({ tab, label, status }) =>
        <CheckItem key={tab} productId={product.id} tab={tab} label={label} status={status} />)}
      {compatibility && <Suspense fallback={<CheckItem productId={product.id} tab="compatibilitate" status={{ text: "Se încarcă…" }} />}>
        <CompatibilityCheck productId={product.id} summary={compatibility} />
      </Suspense>}
    </ul>
  </section>;
}

function ProductCommercial({ product, pricing, allowed }: { product: Product; pricing: Workspace["pricing"]; allowed: boolean }) {
  return <section className="pim-card command-operational">
    <PanelHeading icon={Tag}>Informații comerciale</PanelHeading>
    {pricing ? <>
      <Facts values={[
        ["Preț de bază", pricing.base ? priceLabel(pricing.base.amountMinor, pricing.base.currency) : "Neînregistrat"],
        ...overviewPrices(pricing).map(range => [
          "Prețuri pe SKU · " + range.currency,
          <span key={range.currency}>{range.min === range.max ? priceLabel(range.min, range.currency)
            : priceLabel(range.min, range.currency) + " – " + priceLabel(range.max, range.currency)}
            {range.covered < product.variants.length && <small className="command-coverage">{range.covered} din {product.variants.length} SKU-uri cu preț</small>}
          </span>,
        ] as const),
        ["Promoție activă", "Date indisponibile"],
      ]} />
      {!pricing.rows.length && <p>Prețurile pe SKU sunt neînregistrate.</p>}
    </> : <p>{allowed ? "Datele de preț sunt indisponibile." : "Acces restricționat la prețuri."}</p>}
    {allowed && <Link className="command-inline-link" href={productWorkspaceHref(product.id, "preturi")}>Gestionează prețurile <ArrowUpRight size={14} /></Link>}
  </section>;
}

function ProductInventory({ product, inventory, allowed }: { product: Product; inventory: Workspace["inventory"]; allowed: boolean }) {
  const stock = inventory ? overviewInventory(inventory, product.variants.length) : undefined;
  return <section className="pim-card command-operational">
    <PanelHeading icon={Boxes}>Stoc și disponibilitate</PanelHeading>
    {inventory && stock ? <>
      <Facts values={[
        ["Stoc fizic în locațiile accesibile", inventory.physical === null ? "Neînregistrat" :
          <SubtleStatus key="physical" tone={BigInt(inventory.physical) > 0n ? "positive" : undefined}>{units(inventory.physical)}</SubtleStatus>],
        ["Depozite accesibile", stock.warehouses],
        ["SKU-uri cu stoc fizic", inventory.physical === null ? "Neînregistrat" : stock.inStock],
        ["SKU-uri cu sold zero", inventory.physical === null ? "Neînregistrat" : stock.zero],
        ["SKU-uri fără sold înregistrat", stock.unknown],
        ...(inventory.physical === null && product.isDemo && product.demoStockQuantity !== null
          ? [["Stoc importat demonstrativ", units(product.demoStockQuantity)] as const] : []),
      ]} />
      <p className="command-note">Rezervările și disponibilul net sunt indisponibile.</p>
    </> : <p>{allowed ? "Datele de stoc sunt indisponibile." : "Acces restricționat la stocuri și locații."}</p>}
    {allowed && <Link className="command-inline-link" href={productWorkspaceHref(product.id, "stocuri")}>Gestionează stocul <ArrowUpRight size={14} /></Link>}
  </section>;
}

function ProductVisibility({ product, data, canViewHistory }: { product: Product; data: Workspace; canViewHistory: boolean }) {
  const state = data.publication?.status ?? (product.publishedAt ? "published" : "draft");
  const last = canViewHistory ? data.history[0] : undefined;
  return <section className="pim-card command-operational">
    <PanelHeading icon={Globe}>Publicare și vizibilitate</PanelHeading>
    <Facts values={[
      ["Stare în catalog", <SubtleStatus key="state" tone={state === "published" ? "positive" : undefined}>{publicationLabels[state]}</SubtleStatus>],
      ["Vizibilitate în magazin", data.preview && product.isDemo ? "Previzualizare demo disponibilă" : "Neconfirmată de WEB"],
      ["Preferință de indexare", data.seo ? data.seo.settings.allowIndexing ? "Permisă" : "Prohibită" : "Indisponibilă"],
      ["Includere în sitemap", "Neconfirmată de website"],
      ["Condiție de publicare", data.publication ? data.publication.blocker ? "Necesită cel puțin un SKU" : "Condiția SKU este îndeplinită" : "Indisponibilă"],
      ...(last ? [["Ultima modificare din extras", <time dateTime={last.at} key="modification">{auditDate.format(new Date(last.at))}</time>] as const] : []),
      ...(product.publishedAt ? [["Ultima publicare", auditDate.format(new Date(product.publishedAt))] as const] : []),
    ]} />
    <Link className="command-inline-link" href={productWorkspaceHref(product.id, "publicare")}>Vezi SEO și publicare <ArrowUpRight size={14} /></Link>
  </section>;
}
