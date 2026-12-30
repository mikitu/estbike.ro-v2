import { registerCounts } from "../../lib/register-counts";
import Link from "next/link";
import { ArrowUpRight, ImageOff } from "lucide-react";
import type { ReactNode } from "react";
import { FilterToolbar } from "../../components/filter-toolbar";
import { SearchInput } from "../../components/search-input";
import { Pagination } from "../../components/management";
import type { RegisterQuery } from "../../components/register";
import { counted } from "../catalogue-taxonomy/model";
import { modes } from "../product-workspace/compatibility-model";
import { MediaImage } from "../product-workspace/media-image";
import { statuses, type Directory, type Entry, type SelectedProduct } from "./catalogue";

export const workspacePath = "/operatiuni/compatibilitate";

export function centreUrl(state: RegisterQuery = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) if (value) params.set(key, value);
  return workspacePath + (params.size ? "?" + params.toString() : "");
}

export function ProductNavigator({ directory, entries, state, selected, site, inline = false }: {
  directory: Directory; entries: Entry[]; state: RegisterQuery; selected?: string; site: string; inline?: boolean;
}) {
  const { filters, page, brands, categories } = directory;
  const hasFilters = Boolean(filters.q || filters.categoryId || filters.brandId || filters.status);
  const filterState = { ...state, offset: undefined };
  const navigation = { ...filterState, ...filters };
  const clear = { ...filterState, q: undefined, categoryId: undefined, brandId: undefined, status: undefined };
  return <section id={inline ? "centre-product-options" : undefined} className={inline ? "centre-products centre-inline-products" : "table-card taxonomy-tree centre-products"}
    aria-label="Selectează produsul">
    <header className="taxonomy-section-head"><h2>Produse</h2></header>
    <FilterToolbar counts={registerCounts(page,"categoryId brandId status")} automatic path={workspacePath} className="centre-filters" label="Filtre produse" resetHref={hasFilters ? centreUrl(clear) : undefined}>
      {Object.entries(filterState).map(([name, value]) => value && !["q", "categoryId", "brandId", "status"].includes(name) &&
        <input key={name} type="hidden" name={name} value={value} />)}
      <SearchInput name="q" defaultValue={filters.q} maxLength={120}
        placeholder="Caută produs, cod sau SKU…" label="Caută produs, cod sau SKU" />
      <select name="categoryId" aria-label="Categorie" defaultValue={filters.categoryId ?? ""}>
        <option value="">Toate categoriile</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <select name="brandId" aria-label="Marcă produs" defaultValue={filters.brandId ?? ""}>
        <option value="">Toate mărcile</option>{brands.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <select name="status" aria-label="Publicare produs" defaultValue={filters.status ?? ""}>
        <option value="">Toate stările</option>{Object.entries(statuses).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select>
    </FilterToolbar>
    {entries.length ? <nav aria-label="Produse din catalog" className="centre-product-list"><ul>
      {entries.map(({ product, image, fitment }) => {
        const chosen = product.id === selected;
        return <li className="taxonomy-tree-row" data-selected={chosen || undefined} key={product.id}>
          <Link href={centreUrl({ ...navigation, productId: product.id, skuId: chosen ? state.skuId : undefined, offset: page.offset ? String(page.offset) : undefined }) + (inline ? "#centre-result" : "")}
            scroll={inline} prefetch={false} aria-current={chosen ? "page" : undefined}>
            <Thumbnail name={product.name} src={image} site={site} />
            <span className="centre-product-caption"><strong>{product.name}</strong>
              <small>{[product.sku, fitment ? fitment.mode ? modes[fitment.mode].title : "Neconfigurată" : "Clasificare indisponibilă"].filter(Boolean).join(" · ")}</small></span>
            {fitment && <small className="taxonomy-count" title="Reguli active pentru produs" aria-label={`${fitment.summary.rules} reguli active`}>{counted(fitment.summary.rules)}</small>}
          </Link>
        </li>;
      })}
    </ul></nav> : <p className="taxonomy-empty">{hasFilters ? "Niciun produs pentru filtrele alese." : "Catalogul nu are produse disponibile."}</p>}
    <Pagination compact base={workspacePath} state={navigation} page={page} />
  </section>;
}

export function SelectedHeading({ product, image, site, fitment, actions }: {
  product: SelectedProduct; image?: string; site: string; fitment?: Entry["fitment"]; actions?: ReactNode;
}) {
  return <section className="table-card taxonomy-category">
    <header className="taxonomy-section-head">
      <div className="taxonomy-heading">
        <Thumbnail name={product.name} src={image} site={site} large />
        <div><h2>{product.name}</h2>
          <p>{[product.sku, product.brandName, product.categoryName, `${counted(product.variants.length)} variante`].filter(Boolean).join(" · ")}</p>
          {fitment && <span className="taxonomy-chip centre-classification">{fitment.mode ? modes[fitment.mode].title : "Neconfigurată"}</span>}
        </div>
      </div>
      <div className="taxonomy-tools">
        {actions}
        <Link className="taxonomy-action" href={"/operatiuni/produse/" + product.id + "?tab=compatibilitate"}>Vezi produsul <ArrowUpRight size={15} aria-hidden="true" /></Link>
      </div>
    </header>
  </section>;
}

function Thumbnail({ name, src, site, large }: { name: string; src?: string; site: string; large?: boolean }) {
  return <span className="centre-thumb" data-large={large || undefined}>
    {src ? <MediaImage src={src} site={site} alt={large ? name : ""} /> : <ImageOff size={large ? 21 : 16} aria-hidden="true" />}
  </span>;
}
