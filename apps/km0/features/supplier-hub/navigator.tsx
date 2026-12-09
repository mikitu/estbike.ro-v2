import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { Pagination } from "../../components/management";
import type { RegisterQuery } from "../../components/register";
import { preferredIntegration, supplierPath, supplierUrl, type Supplier } from "./model";

export function SupplierNavigator({ page, q, selected, state }: {
  page: { items: Supplier[]; offset: number; limit: number; hasMore: boolean };
  q?: string; selected?: string; state: RegisterQuery;
}) {
  const current = { ...state, q };
  return <aside className="table-card taxonomy-tree supplier-navigator" aria-label="Director furnizori">
    <header><h2>Furnizori {!q && !page.offset && !page.hasMore && <span>({page.items.length})</span>}</h2></header>
    <form className="supplier-search" action={supplierPath}>
      {Object.entries(state).map(([key, value]) => value && key !== "offset" && key !== "q" && <input key={key} type="hidden" name={key} value={value} />)}
      <label className="taxonomy-search"><Search size={16} aria-hidden="true" /><input name="q" type="search" key={q}
        aria-label="Caută furnizor" placeholder="Caută după nume sau cod…" maxLength={120} defaultValue={q} /></label>
      <div className="taxonomy-tools"><button className="taxonomy-action" type="submit">Caută</button>
        {q && <Link className="taxonomy-action" href={supplierUrl(state)} scroll={false}>Resetează</Link>}</div>
    </form>
    {page.items.length ? <nav className="supplier-list" aria-label="Furnizori din director">
      <ul>{page.items.map(item => <li className="taxonomy-tree-row" key={item.id} data-selected={item.id === selected || undefined}>
        <Link href={supplierUrl({ ...current, supplierId: item.id, offset: page.offset ? String(page.offset) : undefined })}
          aria-current={item.id === selected ? "page" : undefined} prefetch={false} scroll={false}>
          <Building2 size={17} aria-hidden="true" /><span><strong>{item.name}</strong>
            <small>{item.code} · {preferredIntegration(item.profile.integration)}</small></span>
        </Link>
      </li>)}</ul>
    </nav> : <p className="taxonomy-empty">{q ? "Niciun furnizor pentru căutarea aleasă." : "Niciun furnizor înregistrat."}</p>}
    <Pagination compact base={supplierPath} state={current} page={page} />
  </aside>;
}
