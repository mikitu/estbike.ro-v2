import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ImageIcon } from "lucide-react";
import { Photo } from "./fields";
import type { Product, Workspace } from "./types";
import { publicationLabels } from "./publication";

export function ProductEditorHeader({
  product,
  data,
  site,
  convert,
  publish,
  busy,
}: {
  product: Product;
  data: Workspace;
  site: string;
  convert?: () => void;
  publish?: () => void;
  busy: boolean;
}) {
  const image = data.media.find((item) => item.role === "product");
  return (
    <>
      <nav className="breadcrumbs" aria-label="Fir de navigare">
        <Link href="/operatiuni">KM0</Link> / Catalog și stocuri /{" "}
        <Link href="/operatiuni/produse">Catalog produse</Link> / {product.name}
      </nav>
      <div className="pim-top">
        <Link href="/operatiuni/produse">
          <ArrowLeft size={15} /> Înapoi la catalog
        </Link>
        <div className="pim-tools">
          {data.preview && (
            <a
              className="pim-button"
              href={site + "/produse/" + encodeURIComponent(product.slug)}
              target="_blank"
              rel="noreferrer"
            >
              Previzualizare pe website <ArrowUpRight size={15} />
            </a>
          )}
          {convert && (
            <button className="pim-button" type="button" disabled={busy} onClick={convert}
              title={busy ? "Salvează sau anulează modificările înainte de conversie." : undefined}>
              Transformă în produs real
            </button>
          )}
          {publish && <button className="pim-button" type="button" disabled={busy} onClick={publish}>Publică</button>}
        </div>
      </div>
      <div className="pim-product-title">
        <div className="pim-product-thumbnail">
          {image ? (
            <Photo src={image.src} site={site} alt={image.alt || product.name} />
          ) : (
            <ImageIcon aria-hidden="true" size={28} />
          )}
        </div>
        <div>
          <h1>{product.name}</h1>
          <div className="pim-meta">
            <code>{product.sku ?? "Fără cod de produs"}</code>
            <span>{product.brandName}</span>
            <span>{product.categoryName}</span>
            <span className="status">{data.publication ? publicationLabels[data.publication.status] : product.publishedAt ? "Publicat" : "Ciornă"}</span>
            {product.isDemo && <span className="demo-tag">Date demonstrative</span>}
          </div>
        </div>
      </div>
    </>
  );
}
