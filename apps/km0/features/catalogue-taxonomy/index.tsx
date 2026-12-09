import Link from "next/link";
import { Folder, Layers3, Tag } from "lucide-react";
import type { RegisterQuery } from "../../components/register";
import type { Principal } from "../../lib/access";
import type { Km0Api } from "../../lib/staff-api";
import { CategoryWorkspace } from "./categories";
import { AttributeLibrary } from "./library";
import "./taxonomy.css";

export function TaxonomyHeading() {
  return <>
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Catalog și stocuri / Categorii și atribute</nav>
    <h1 className="taxonomy-title"><span className="taxonomy-icon"><Layers3 size={29} aria-hidden="true" /></span>Categorii și atribute</h1>
  </>;
}

export async function CatalogueTaxonomy({ api, principal, path, id, query }: {
  api: Km0Api; principal: Principal; path: string; id?: string; query: RegisterQuery;
}) {
  const library = !id && (query.tab === "biblioteca" || query.tab === "atribute" && !query.categoryId);
  const workspace = library ? await AttributeLibrary({ api, path, query }) : await CategoryWorkspace({ api, principal, path, id, query });
  return <div className="taxonomy">
    <TaxonomyHeading />
    <nav className="taxonomy-tabs" aria-label="Categorii și atribute">
      <Link href={path} aria-current={!library ? "page" : undefined}><Folder size={18} aria-hidden="true" />Categorii</Link>
      <Link href={path + "?tab=biblioteca"} aria-current={library ? "page" : undefined}><Tag size={18} aria-hidden="true" />Biblioteca de atribute</Link>
    </nav>
    {query.salvat === "1" && <p className="notice" role="status">Categoria a fost salvată.</p>}
    {workspace}
  </div>;
}
