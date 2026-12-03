"use client";

import { LayoutGrid, List } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { catalogueHref, sortOptions, type CatalogueQuery, type CatalogueRoute, type CatalogueSort } from "../../lib/shop/catalogue-query";

export function CatalogueToolbar({ query, route }: { query: CatalogueQuery; route: CatalogueRoute }) {
  const router = useRouter();
  return (
    <div className="catalogue-toolbar">
      <label> Sortează după
        <select value={query.sort} onChange={(event) => router.push(catalogueHref(route, {
          ...query, sort: event.target.value as CatalogueSort, page: 1,
        }), { scroll: false })}>
          {sortOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <div aria-label="Mod de afișare" className="catalogue-view-options">
        <Link scroll={false} href={catalogueHref(route, { ...query, view: "grid" })} aria-label="Afișare grilă" aria-current={query.view === "grid" ? "true" : undefined}><LayoutGrid aria-hidden="true" /></Link>
        <Link scroll={false} href={catalogueHref(route, { ...query, view: "list" })} aria-label="Afișare listă" aria-current={query.view === "list" ? "true" : undefined}><List aria-hidden="true" /></Link>
      </div>
    </div>
  );
}
