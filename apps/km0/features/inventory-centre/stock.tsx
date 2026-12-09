import Link from "next/link";
import { ClipboardList, Eye, ImageOff, SlidersHorizontal } from "lucide-react";
import { IconAction } from "../../components/actions";
import { DataTable, Pagination } from "../../components/management";
import { MediaImage } from "../product-workspace/media-image";
import { optionLabel, variantImage } from "../product-workspace/variant-data";
import { units } from "../product-workspace/inventory-data";
import { inventoryHref, movementPath, stockPath, type InventoryQuery } from "./model";
import type { Location, StockRow, VariantProduct } from "./data";

export function StockIdentity({ item, metadata, site }: {
  item: Pick<StockRow, "product" | "sku">; metadata?: VariantProduct; site: string;
}) {
  const { variant, data, product } = metadata ?? {};
  const image = data && variant ? variantImage(data, variant.attributes.colour) : undefined;
  const identity = variant ? [variant.attributes.size, variant.attributes.colour].map(optionLabel).filter(Boolean).join(" · ") || variant.label : undefined;
  const name = product?.name ?? item.product;
  return <div className="stock-centre-row-name">
    <span className="stock-centre-image">{image ? <MediaImage src={image.src} site={site} /> : <ImageOff size={17} aria-hidden="true" />}</span>
    <div>{product ? <Link href={`/operatiuni/produse/${product.id}?tab=stocuri`}>{name}</Link> : <strong>{name}</strong>}
      {identity && <small>{identity}</small>}</div>
  </div>;
}

export function StockTable({ rows, site, location, page, state, canAdjust, total }: {
  rows: readonly { item: StockRow; metadata?: VariantProduct }[];
  site: string; location: Location; canAdjust: boolean; total?: number;
  page: { items: readonly StockRow[]; offset: number; limit: number; hasMore: boolean }; state: InventoryQuery;
}) {
  return <section className="table-card taxonomy-table-card stock-centre-table stock-centre-section">
    <div className="taxonomy-section-head"><div><h2>Stocuri</h2><p>{location.name} · Un rând pentru fiecare SKU înregistrat</p></div></div>
    <DataTable label="Solduri fizice pe SKU" columns={["Produs", "SKU", "EAN / GTIN", "Stoc fizic", "Rezervat", "Disponibil", "Acțiuni"]}
      emptyCell={<div className="stock-centre-empty">{state.q ? "Niciun SKU nu corespunde căutării." : "Nu există poziții de stoc pe această pagină."}</div>}
      rows={rows.map(({ item, metadata }) => ({
        key: item.variantId,
        cells: [
          <StockIdentity key="product" item={item} metadata={metadata} site={site} />,
          <span key="sku" className="stock-centre-sku">{item.sku}</span>,
          <span key="ean" className="taxonomy-soft">EAN necunoscut</span>,
          <span key="physical" className="stock-centre-quantity" data-zero={item.physicalQuantity === 0 || undefined}>{units(item.physicalQuantity)}</span>,
          <span key="reserved" title="Cantitate rezervată indisponibilă" aria-label="Cantitate rezervată indisponibilă" className="taxonomy-soft">—</span>,
          <span key="available" title="Disponibil comercial indisponibil" aria-label="Disponibil comercial indisponibil" className="taxonomy-soft">—</span>,
          <div key="actions" className="stock-centre-row-actions">
            <IconAction label={`Detalii pentru ${item.sku}`} href={inventoryHref(stockPath, { ...state, inspectie: item.variantId, sku: item.sku })}>
              <Eye size={16} aria-hidden="true" />
            </IconAction>
            <IconAction label={`Istoric pentru ${item.sku}`} href={inventoryHref(movementPath, { location: location.id, variant: item.variantId, q: item.sku, limit: state.limit })}>
              <ClipboardList size={15} aria-hidden="true" />
            </IconAction>
            {canAdjust && <IconAction label={`Ajustează stocul pentru ${item.sku}`} href={inventoryHref(stockPath + "/ajustare", { ...state, variant: item.variantId })}>
              <SlidersHorizontal size={16} aria-hidden="true" />
            </IconAction>}
          </div>,
        ],
      }))} />
    <div className="stock-centre-table-footer">
      <Pagination resize base={stockPath} state={state} page={{ ...page, total }} />
    </div>
  </section>;
}
