import { DemoConversion } from "./demo-conversion";
import { demoValue } from "../../lib/data-scope";
import { FilterToolbar } from "../../components/filter-toolbar";
import Link from "next/link";
import { ArrowUpRight, Folder, FolderOpen, Pencil, Search } from "lucide-react";
import { DataTable, Pagination } from "../../components/management";
import { Action, Field } from "../../components/operations";
import { searchParams, type RegisterQuery } from "../../components/register";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { grants } from "../../lib/operations";
import { reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { loadBrands, loadCategories, productCounts } from "./data";
import { ParentPicker, TaxonomyDrawer } from "./drawer";
import { categoryHref, categoryHierarchy, countLabel, counted, type Category, type CategoryPane, type DirectCount } from "./model";
import { ObservedAttributes, observedGroups } from "./observed";
import { CategoryTree } from "./tree";

function withParams(base: string, extra: Record<string, string | undefined>) {
  const [path, params] = base.split("?");
  const query = new URLSearchParams(params);
  for (const [key, value] of Object.entries(extra)) if (value) query.set(key, value);
  return query.size ? path + "?" + query : path;
}

export async function CategoryWorkspace({ api, principal, path, id, query }: {
  api: Km0Api; principal: Principal; path: string; id?: string; query: RegisterQuery;
}) {
  const allCategories = await loadCategories(api);
  const demo = demoValue(query.demo);
  const categories = demo === undefined ? allCategories : allCategories.filter(item => item.isDemo === (demo === "true"));
  const hierarchy = categoryHierarchy(categories);
  const explicit = reference(id === "nou" ? query.categoryId : id ?? query.categoryId);
  const category = explicit ? hierarchy.byId.get(explicit) : hierarchy.roots[0];
  const pane: CategoryPane = query.view === "produse" ? "produse" : "atribute";
  const search = searchParams(query);
  const tree = query.tree?.slice(0, 120);
  const canManage = hasAllPermissions(principal, grants.category);
  const create = id === "nou";
  const edit = Boolean(!create && category && (query.edit === "1" || reference(id)));
  const categoryBase = categoryHref(path, category?.id, pane, tree, demo);
  const back = withParams(categoryBase, { q: search.q, offset: search.offset ? String(search.offset) : undefined });
  const productsHref = category ? "/operatiuni/produse?categoryId=" + category.id : undefined;
  const [counts, observed, products, brands] = await Promise.all([
    productCounts(api, categories.map(item => item.id), category?.id, "categoryId"),
    category ? api.get("/v1/staff/product-attributes", { query: {
      categoryId: category.id, offset: pane === "atribute" ? search.offset : 0, limit: 100,
    } }) : undefined,
    category && pane === "produse" ? api.get("/v1/staff/products", { query: { categoryId: category.id, ...search } }) : undefined,
    pane === "produse" ? loadBrands(api) : [],
  ]);
  const count = category && counts[category.id];
  const attributeTotal = observed && !observed.hasMore && !observed.offset ? observedGroups(observed.items).length : undefined;
  const brandNames = new Map(brands.map(brand => [brand.id, brand.name]));
  const parents = category ? (demo === undefined ? hierarchy : categoryHierarchy(allCategories)).ancestors.get(category.id) ?? [] : [];
  const demoAncestor = parents.find(item => item.isDemo);
  const paginationState = { demo, categoryId: category?.id, tree, view: pane === "produse" ? pane : undefined };
  return <>
    <p className="taxonomy-intro">Gestionează ierarhia categoriilor și consultă datele produselor asociate.</p>
    {query.convertit === category?.id && category && !category.isDemo && <p className="notice" role="status">Categoria „{category.name}” este acum reală.</p>}
    <div className="taxonomy-layout">
      <CategoryTree allCategories={allCategories} demo={demo} categories={categories} counts={counts} selected={category?.id} path={path} pane={pane} initialSearch={tree}
        create={canManage ? withParams(path + "/nou", paginationState) : undefined} />
      <div className="taxonomy-detail">
        {category ? <>
          <section className="table-card taxonomy-category">
            <header className="taxonomy-section-head">
              <div className="taxonomy-heading"><span className="taxonomy-icon"><FolderOpen size={24} aria-hidden="true" /></span><div>
                <h2>{category.name} {category.isDemo && <span className="demo-tag">Demo</span>}</h2>
                <p>{parents.length ? parents.map(item => item.name).join(" / ") : category.parentId ? "Categorie părinte indisponibilă" : "Categorie principală"}
                  {count && <> · {count.more ? `peste ${counted(count.value)}` : counted(count.value)} {count.value === 1 ? "produs atribuit direct" : "produse atribuite direct"}</>}</p>
              </div></div>
              <div className="taxonomy-tools">
                <Link className="taxonomy-action" href={productsHref!}>Vezi produsele <ArrowUpRight size={15} aria-hidden="true" /></Link>
                {canManage && category.isDemo && <DemoConversion key={category.id}
                  entry={{ kind: "category", id: category.id, name: category.name, parentId: category.parentId }}
                  ancestor={demoAncestor && { name: demoAncestor.name, href: categoryHref(path, demoAncestor.id) }}
                  destination={withParams(back, { demo: demo === "true" ? "false" : undefined, convertit: category.id })} />}
                {canManage && <Link className="taxonomy-action action-button" href={withParams(back, { edit: "1" })} scroll={false} prefetch={false}><Pencil size={15} aria-hidden="true" />Editează</Link>}
              </div>
            </header>
            <CategoryInformation category={category} parents={parents} count={count || undefined} />
          </section>
          <nav className="taxonomy-subtabs" aria-label="Secțiunile categoriei">
            <Link href={categoryHref(path, category.id, "atribute", tree, demo)} scroll={false} prefetch={false}
              aria-current={pane === "atribute" ? "page" : undefined}>Atribute {attributeTotal !== undefined && `(${counted(attributeTotal)})`}</Link>
            <Link href={categoryHref(path, category.id, "produse", tree, demo)} scroll={false} prefetch={false}
              aria-current={pane === "produse" ? "page" : undefined}>Produse {count && `(${countLabel(count)})`}</Link>
          </nav>
          {pane === "atribute" && observed && <section className="table-card taxonomy-table-card">
            <header className="taxonomy-section-head"><div>
              <h2>Atributele categoriei</h2>
              <p>Valori preluate de pe produsele atribuite direct categoriei.</p>
            </div><Link className="taxonomy-action" href={path + "?tab=biblioteca" + (category.isDemo ? "&catalog=demo" : "")}>Biblioteca de atribute <ArrowUpRight size={15} aria-hidden="true" /></Link></header>
            <ObservedAttributes items={observed.items} selectedKey={query.attribute} selectedLevel={query.level} returnTo={back}
              partial={observed.hasMore || observed.offset > 0} link={(attribute, level) => withParams(back, { attribute, level })} />
            {(observed.hasMore || observed.offset > 0) && <p className="taxonomy-soft">Afișăm valorile din pagina curentă. Același atribut poate apărea pe mai multe pagini.</p>}
            <Pagination base={path} state={paginationState} page={observed} />
          </section>}
          {pane === "produse" && products && <section className="table-card taxonomy-table-card">
            <header className="taxonomy-section-head"><div><h2>Produsele categoriei</h2><p>Produse atribuite direct. Deschide fișa pentru configurarea produsului.</p></div></header>
            <FilterToolbar automatic path={path} label="Filtre produse" className="taxonomy-filters"
              resetHref={withParams(categoryBase,{limit:String(products.limit)})}>
              <input type="hidden" name="limit" value={products.limit} />
              <input type="hidden" name="categoryId" value={category.id} /><input type="hidden" name="view" value="produse" />
              {demo && <input type="hidden" name="demo" value={demo} />}
              {tree && <input type="hidden" name="tree" value={tree} />}
              <label className="taxonomy-search"><Search size={17} aria-hidden="true" /><input type="search" name="q" defaultValue={search.q}
                placeholder="Caută produs sau SKU…" maxLength={120} aria-label="Caută produs sau SKU" /></label>
      </FilterToolbar>
            <DataTable label="Produsele categoriei" columns={["Produs", "Cod produs", "Marcă", "Publicare", "Acțiuni"]}
              emptyCell={<div className="taxonomy-empty">{search.q ? "Niciun produs pentru această căutare." : "Categoria nu are produse atribuite direct."}</div>}
              rows={products.items.map(item => {
                const href = "/operatiuni/produse/" + item.id;
                return { key: item.id, cells: [<Link key="name" href={href} className="taxonomy-product-name">{item.name}</Link>, item.sku ?? "—",
                  brandNames.get(item.brandId ?? "") ?? "—", <span key="status" className="taxonomy-chip" data-positive={Boolean(item.publishedAt) || undefined}>
                    {item.publishedAt ? "Publicat" : "Ciornă"}</span>,
                  <Link key="open" className="taxonomy-icon-action" href={href} title="Deschide fișa" aria-label={`Deschide ${item.name}`}><ArrowUpRight size={16} aria-hidden="true" /></Link>,
                ] };
              })} />
            <Pagination resize base={path} state={{ ...paginationState, q: search.q }} page={products} />
          </section>}
        </> : <section className="table-card taxonomy-empty">
          <Folder size={25} aria-hidden="true" /><h2>{categories.length ? "Categoria nu a fost găsită" : "Nicio categorie disponibilă"}</h2>
          <p>{categories.length ? "Alege o categorie din arbore." : demo ? "Schimbă filtrul pentru tipul datelor." : "Categoriile create în catalog vor apărea aici."}</p>
        </section>}
      </div>
    </div>
    {(create || edit) && <TaxonomyDrawer key={create ? "new" : explicit ?? category?.id} title={create ? "Categorie nouă" : "Editează categoria"} returnTo={back} editable={canManage}>
      {canManage ? <Action principal={principal} operation={create ? "category" : "renameCategory"}
        target={create ? undefined : category?.id} title={create ? "Creează categoria" : "Salvează denumirea"}>
        {!create && <><input type="hidden" name="expectedName" value={category?.name ?? ""} />
          {pane === "produse" && <input type="hidden" name="categoryView" value={pane} />}</>}
        <Field name="name" label="Nume categorie" max={120} value={create ? undefined : category?.name} />
        {create && <ParentPicker options={allCategories.map(item => ({
          id: item.id, name: [...(hierarchy.ancestors.get(item.id) ?? []).map(parent => parent.name), item.name].join(" / "),
        }))} />}
        <p className="taxonomy-soft">{create ? "Identificatorul URL se generează automat la salvare." : `Identificator URL existent: ${category?.slug ?? "—"}.`}</p>
      </Action> : <p className="taxonomy-soft">Contul tău poate consulta categoriile.</p>}
    </TaxonomyDrawer>}
  </>;
}

function CategoryInformation({ category, parents, count }: { category: Category; parents: Category[]; count?: DirectCount }) {
  return <div className="taxonomy-info">
    <h3>Informații categorie</h3>
    <dl>
      <div><dt>Nume categorie</dt><dd>{category.name}</dd></div>
      <div><dt>Identificator URL</dt><dd className="taxonomy-slug">{category.slug}</dd></div>
      <div><dt>Categorie părinte</dt><dd>{parents.at(-1)?.name ?? (category.parentId ? "Indisponibilă" : "Principală")}</dd></div>
      <div><dt>Produse atribuite direct</dt><dd>{count ? countLabel(count) : "Indisponibil"}</dd></div>
    </dl>
    <p className="taxonomy-soft">Vizibilitatea în magazin și universurile categoriei nu sunt disponibile prin API.</p>
  </div>;
}
