import Link from "next/link";
import { Eye, ImageOff, Pencil } from "lucide-react";
import { IconAction } from "../../components/actions";
import { units } from "../product-workspace/inventory-data";
import { MediaImage } from "../product-workspace/media-image";
import { productWorkspaceHref } from "../product-workspace/navigation";
import { priceLabel } from "../product-workspace/pricing-data";
import type { CatalogueColumn, CatalogueRow } from "./table";
import type { ProductRowData, VariantRowData } from "./contracts";
import { dateTime } from "../../lib/presentation";
import { catalogueHref } from "./model";
import { EditIdentity, LinkCatalogueSupplier, VerifySmartBill } from "./operations";

const site = (process.env.ESTBIKE_SITE_BASE_URL ?? "http://127.0.0.1:3002").replace(/\/$/, "");

function CatalogueIdentity({ name, href, image, secondary }: { name: string; href: string; image?: string | null; secondary?: string }) {
  return <div className="catalogue-identity">
    <span className="catalogue-thumb">{image ? <MediaImage src={image} site={site} /> : <ImageOff size={17} aria-hidden="true" />}</span>
    <div><Link href={href} prefetch={false}>{name}</Link>{secondary && <small>{secondary}</small>}</div>
  </div>;
}

export function productColumns(pricing: boolean, inventory: boolean, supplier: boolean): CatalogueColumn[] {
  return [
    { id: "brand", label: "Marcă", initial: true }, { id: "category", label: "Categorie", initial: true },
    { id: "code", label: "Cod produs", initial: true }, { id: "variants", label: "Variante", initial: true },
    ...(pricing ? [{ id: "price", label: "Preț (de la)", initial: true }, { id: "price-range", label: "Interval prețuri SKU" }] : []),
    ...(inventory ? [{ id: "stock", label: "Stoc fizic", initial: true }] : []),
    { id: "status", label: "Stare", initial: true },
    ...(supplier ? [{ id: "supplier", label: "Furnizori asociați" }] : []),
    { id: "slug", label: "Identificator URL" }, { id: "readiness", label: "Condiție publicare" }, { id: "media", label: "Fotografie principală" },
  ];
}

const publicationLabels = { published: "Publicat", draft: "Ciornă", unpublished: "Retras" } as const;
function prices(input: ProductRowData["prices"]) {
  const ordered = [...input ?? []].sort((a, b) => a.currency === b.currency ? 0 : a.currency === "RON" ? -1 : 1);
  const minimum = ordered.map(item => priceLabel(item.min, item.currency)).join(" · ");
  const range = ordered.map(item => {
    const first = priceLabel(item.min, item.currency);
    return item.min === item.max ? first : first + " – " + priceLabel(item.max, item.currency);
  }).join(" · ");
  return { minimum, range };
}

export function productRow(item: ProductRowData, canEdit: boolean): CatalogueRow {
  const href = productWorkspaceHref(item.id, "general");
  const price = prices(item.prices);
  const preview = item.preview ? site + "/produse/" + encodeURIComponent(item.slug) : undefined;
  return { id: item.id, version: item.version, name: item.name, href,
    demo: item.isDemo ? { category: item.demoCategory, brand: item.demoBrand } : undefined, cells: {
    identity: <><CatalogueIdentity name={item.name} href={href} image={item.image} />
      {item.matchedVariant && <Link className="catalogue-match" href={productWorkspaceHref(item.id, "sku") + "&varianta=" + encodeURIComponent(item.matchedVariant.id)}>
        SKU găsit · {item.matchedVariant.sku}
      </Link>}</>,
    brand: item.brand ?? "—", category: item.category, code: <span className="catalogue-code">{item.code ?? "—"}</span>,
    variants: <Link className="taxonomy-chip" href={catalogueHref({ view: "variante", productId: item.id })}
      aria-label={item.skuCount + " variante pentru " + item.name}>{item.skuCount}</Link>,
    price: price.minimum ? <span className="catalogue-price" title={price.range}>{price.minimum}</span> : "—",
    "price-range": price.range ? <span className="catalogue-price">{price.range}</span> : "—",
    stock: item.physical != null ? <span className="catalogue-price" title="Sold însumat în depozitele autorizate">{units(item.physical)}</span> : "—",
    status: <span className="catalogue-status"><span className="status" data-status={item.status === "published" ? "completed" : "draft"}>{publicationLabels[item.status]}</span>
      {item.isDemo && <span className="demo-tag">Demo</span>}</span>,
    slug: item.slug, supplier: item.supplierCount ?? "—",
    readiness: <Link href={productWorkspaceHref(item.id, "publicare")}>
      {item.skuCount ? "Condiție SKU îndeplinită" : "Necesită SKU"}</Link>,
    media: item.image ? "Asociată" : "Lipsește",
    actions: <span className="catalogue-row-actions">
      {preview && <IconAction href={preview} label={"Previzualizează " + item.name}><Eye size={16} aria-hidden="true" /></IconAction>}
      {canEdit && <IconAction href={href + "?actiune=editare"} label={"Editează " + item.name}><Pencil size={15} aria-hidden="true" /></IconAction>}
      {!canEdit && !preview && <IconAction href={href} label={"Deschide fișa " + item.name}><Eye size={16} aria-hidden="true" /></IconAction>}
    </span>,
  } };
}

export function variantColumns(pricing: boolean, inventory: boolean, supplier: boolean, smartBill: boolean): CatalogueColumn[] {
  return [
    { id: "brand", label: "Marcă", initial: true }, { id: "sku", label: "SKU", initial: true },
    { id: "ean", label: "EAN / GTIN", initial: true },
    ...(pricing ? [{ id: "price", label: "Preț de vânzare", initial: true }] : []),
    ...(inventory ? [{ id: "stock", label: "Stoc fizic", initial: true }] : []),
    { id: "identity-status", label: "Stare GTIN", initial: true },
    { id: "mapping", label: "Mapare SmartBill", initial: smartBill },
    { id: "external", label: "Referință SmartBill", initial: smartBill },
    { id: "verified", label: "Verificat la", initial: smartBill },
    { id: "mpn", label: "MPN" },
    ...(supplier ? [{ id: "supplier", label: "Referințe de furnizor" }] : []),
  ];
}

export function variantRow(item: VariantRowData, canEdit: boolean, suppliers: { id: string; name: string }[], smartBill: boolean, canVerify: boolean): CatalogueRow {
  const href = productWorkspaceHref(item.productId, "sku") + "&varianta=" + encodeURIComponent(item.id);
  const price = prices(item.prices);
  const details = [item.size, item.colour].filter(Boolean).join(" · ") || item.label;
  return { id: item.id, version: item.version, name: item.sku, href, cells: {
    identity: <CatalogueIdentity name={item.product} href={href} image={item.image} secondary={details} />,
    brand: item.brand ?? "—", sku: <span className="catalogue-code">{item.sku}</span>,
    supplier: item.suppliers?.join(" / ") || "—",
    ean: item.gtin ? <span className="catalogue-code">{item.gtin}</span> : "—", mpn: item.mpn ?? "—",
    price: price.minimum || "—", stock: item.physical != null ? units(item.physical) : "—",
    "identity-status": item.gtin ? "GTIN înregistrat" : "EAN necunoscut",
    mapping: item.smartBill ? { matched: "Asociat", conflict: "Conflict", not_found: "Negăsit" }[item.smartBill.status] :
      smartBill && item.gtin ? "Necesită verificare" : "—",
    external: item.smartBill?.externalReference ?? "—", verified: item.smartBill ? dateTime(item.smartBill.verifiedAt) : "—",
    actions: <span className="catalogue-row-actions">
      <IconAction href={href} label={"Deschide varianta " + item.sku}><Eye size={16} aria-hidden="true" /></IconAction>
      {smartBill && canVerify && item.gtin && !item.isDemo && <VerifySmartBill id={item.id} sku={item.sku} version={item.version} />}
      {suppliers.length > 0 && !item.isDemo && <LinkCatalogueSupplier variant={{ id: item.id, sku: item.sku, version: item.version }} suppliers={suppliers} />}
      {canEdit && !item.isDemo && <EditIdentity variant={{ id: item.id, gtin: item.gtin, mpn: item.mpn, version: item.version, sku: item.sku }} />}
    </span>,
  } };
}
