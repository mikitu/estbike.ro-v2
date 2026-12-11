import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { RegistryFilterBar } from "./registry-filter-bar";
import { SearchInput } from "./search-input";
import { Pagination } from "./management";
import { pageQuery } from "../lib/presentation";

export type RegisterQuery = Record<string, string | undefined>;
export function searchParams(query: RegisterQuery) {
  return { ...pageQuery(query.offset, query.limit), q: query.q?.trim().slice(0, 120) || undefined };
}

export function Register({ path, query, hint, search, action, children, page, controls, state = {} }: {
  path: string; query: RegisterQuery; hint: string; search: string; action?: { href: string; label: string };
  children: ReactNode; page: { limit: number; offset: number; hasMore: boolean };
  controls?: ReactNode; state?: RegisterQuery;
}) {
  const retained = Object.entries({ ...state, limit: String(page.limit) }).filter((pair): pair is [string, string] => Boolean(pair[1]));
  return <div className="operation-stack catalogue-register">
    <div className="product-topline"><p>{hint}</p>
      {action && <Link className="product-add" href={action.href}><Plus size={16} aria-hidden="true" />{action.label}</Link>}
    </div>
    <div className="table-card">
      <RegistryFilterBar path={path} label={search} resetHref={path + "?" + new URLSearchParams(retained)}
        context={retained.map(([key, value]) => <input key={key} name={key} type="hidden" value={value} />)}
        search={<SearchInput name="q" defaultValue={query.q} maxLength={120} label={search} placeholder={search + "…"} />}>
        {controls}
      </RegistryFilterBar>
    </div>
    {children}
    <Pagination resize base={path} state={{ ...state, q: query.q }} page={page} />
  </div>;
}

export function Editor({ back, children }: { back: string; children: ReactNode }) {
  return <div className="operation-stack product-editor register-editor">
    <Link className="product-back" href={back}><ArrowLeft size={16} aria-hidden="true" />Înapoi la listă</Link>
    {children}
  </div>;
}
