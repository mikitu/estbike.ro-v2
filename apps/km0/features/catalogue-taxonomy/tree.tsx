"use client";

import { FilterToolbar } from "../../components/filter-toolbar";
import { demoChoices } from "../../lib/data-scope";
import Link from "next/link";
import { ChevronDown, ChevronRight, Folder, FolderOpen, PanelLeft, Plus, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { categoryHref, categoryHierarchy, countLabel, counted, normalize, type Category, type CategoryPane, type DirectCount } from "./model";

export function CategoryTree({ allCategories, demo, categories, counts, selected, path, pane, create, initialSearch }: {
  allCategories: Category[]; demo?: string; categories: Category[]; counts: Record<string, DirectCount>; selected?: string;
  path: string; pane: CategoryPane; create?: string; initialSearch?: string;
}) {
  const [term, setTerm] = useState(initialSearch ?? "");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const hierarchy = useMemo(() => categoryHierarchy(categories), [categories]);
  const termKey = normalize(term);
  const totals={"true":0,"false":0};
  const allHierarchy=useMemo(()=>categoryHierarchy(allCategories),[allCategories]);
  for(const item of allCategories) {
    const path=[...(allHierarchy.ancestors.get(item.id)??[]).map(parent=>parent.name),item.name,item.slug];
    if(!termKey||normalize(path.join(" / ")).includes(termKey)) totals[item.isDemo?"true":"false"]++;
  }
  const selectedAncestors = new Set(hierarchy.ancestors.get(selected ?? "")?.map(item => item.id));
  const matches = new Set<string>();
  const visible = new Set<string>();
  if (termKey) for (const category of categories) {
    const ancestors = hierarchy.ancestors.get(category.id) ?? [];
    if (normalize([...ancestors.map(item => item.name), category.name, category.slug].join(" / ")).includes(termKey)) {
      matches.add(category.id);
      visible.add(category.id);
      for (const ancestor of ancestors) visible.add(ancestor.id);
    }
  }

  function renderNodes(nodes: Category[]): ReactNode {
    return <ul>{nodes.filter(item => !termKey || visible.has(item.id)).map(category => {
      const branch = (hierarchy.children.get(category.id) ?? []).filter(child => !termKey || visible.has(child.id));
      const isSelected = category.id === selected;
      const open = branch.length > 0 && (termKey ? true : expanded[category.id] ?? selectedAncestors.has(category.id));
      const FolderIcon = isSelected || open ? FolderOpen : Folder;
      const Chevron = open ? ChevronDown : ChevronRight;
      const count = counts[category.id];
      return <li key={category.id}>
        <div className="taxonomy-tree-row" data-selected={isSelected || undefined}>
          {branch.length ? <button type="button" className="taxonomy-chevron" aria-expanded={open}
            disabled={Boolean(termKey)} aria-label={`${open ? "Restrânge" : "Extinde"} ${category.name}`}
            onClick={() => setExpanded(previous => ({ ...previous, [category.id]: !open }))}><Chevron size={15} aria-hidden="true" /></button>
            : <span className="taxonomy-chevron" aria-hidden="true" />}
          <Link href={categoryHref(path, category.id, pane, term.trim(), demo)} scroll={false} prefetch={false}
            aria-current={isSelected ? "page" : undefined} onClick={() => setMobileOpen(false)}>
            <FolderIcon size={17} aria-hidden="true" /><span>{category.name}</span>
              {category.isDemo && <small className="demo-tag">Demo</small>}
            {count && <small className="taxonomy-count" title="Produse atribuite direct categoriei"
              aria-label={`${count.more ? "Peste " : ""}${count.value} produse atribuite direct`}>{countLabel(count)}</small>}
          </Link>
        </div>
        {open && renderNodes(branch)}
      </li>;
    })}</ul>;
  }

  return <aside className="table-card taxonomy-tree" data-mobile-open={mobileOpen || undefined} aria-label="Ierarhia categoriilor">
    <header>
      <h2>Categorii <span>({counted(categories.length)})</span></h2>
      {create && <Link className="action-button taxonomy-action" href={create} scroll={false} prefetch={false}><Plus size={16} aria-hidden="true" />Categorie nouă</Link>}
    </header>
    <button className="taxonomy-mobile-tree" aria-expanded={mobileOpen} aria-controls="taxonomy-category-tree"
      type="button" onClick={() => setMobileOpen(!mobileOpen)}><PanelLeft size={17} aria-hidden="true" />{mobileOpen ? "Ascunde arborele" : "Schimbă categoria"}</button>
    <div id="taxonomy-category-tree">
      <FilterToolbar automatic path={path} label="Filtre categorii" resetHref={categoryHref(path, undefined, pane)} showReset={false}>
        {pane === "produse" && <input type="hidden" name="view" value="produse" />}
        <input type="hidden" name="tree" value={term.trim()} />
        <label>Tipul datelor<select name="demo" key={demo ?? ""} defaultValue={demo ?? ""}>
          <option value="">Toate ({totals.true+totals.false})</option>
          {Object.entries(demoChoices).map(([key, label]) => <option key={key} value={key} disabled={!totals[key as keyof typeof totals]}>{label} ({totals[key as keyof typeof totals]})</option>)}
        </select></label>
      </FilterToolbar>
      <label className="taxonomy-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Caută categorie"
        value={term} maxLength={120} onChange={event => setTerm(event.target.value)} placeholder="Caută categorie…" /></label>
      {!categories.length && <p className="taxonomy-empty">Nicio categorie pentru această selecție.</p>}
      {termKey && !matches.size && <p className="taxonomy-empty" role="status">Nicio categorie nu corespunde căutării.</p>}
      {categories.length > 0 && (!termKey || matches.size > 0) && <nav aria-label="Categorii din catalog">{renderNodes(hierarchy.roots)}</nav>}
    </div>
  </aside>;
}
