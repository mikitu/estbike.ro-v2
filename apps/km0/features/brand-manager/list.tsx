"use client";

import Link from "next/link";
import { PanelLeft, Plus, Search } from "lucide-react";
import { useState } from "react";
import type { components } from "../../../../packages/contracts/api";
import { countLabel, counted, normalize, type DirectCount } from "../catalogue-taxonomy/model";
import { BrandLogo } from "./logo";

type Brand = components["schemas"]["ProductBrand"];

export function BrandList({ brands, counts, selected, create, path, initialSearch }: {
  brands: Brand[]; counts: Record<string, DirectCount>; selected?: string; create?: string; path: string; initialSearch?: string;
}) {
  const [term, setTerm] = useState(initialSearch ?? "");
  const [logo, setLogo] = useState("");
  const [open, setOpen] = useState(false);
  const matching = brands.filter(brand => normalize(brand.name + " " + brand.slug).includes(normalize(term)));
  const withLogo = matching.filter(brand=>brand.hasLogo).length;
  const visible = matching.filter(brand => (logo === "" || brand.hasLogo === (logo === "present")));
  return <aside className="table-card taxonomy-tree brand-list" data-mobile-open={open || undefined} aria-label="Lista mărcilor">
    <header><h2>Mărci <span>({counted(brands.length)})</span></h2>
      {create && <Link href={create} className="taxonomy-action action-button" scroll={false} prefetch={false}><Plus size={16} aria-hidden="true" />Marcă nouă</Link>}</header>
    <button type="button" className="taxonomy-mobile-tree" aria-expanded={open} aria-controls="brand-list-content"
      onClick={() => setOpen(!open)}><PanelLeft size={17} aria-hidden="true" />{open ? "Ascunde lista" : "Schimbă marca"}</button>
    <div id="brand-list-content">
      <div className="brand-list-filters">
        <label className="taxonomy-search"><Search size={17} aria-hidden="true" /><input type="search" aria-label="Caută marcă"
          placeholder="Caută marcă…" maxLength={120} value={term} onChange={event => setTerm(event.target.value)} /></label>
        <select aria-label="Filtrează după logo" value={logo} onChange={event => setLogo(event.target.value)}>
          <option value="">Toate ({matching.length})</option>
          <option value="present" disabled={!withLogo}>Cu logo ({withLogo})</option>
          <option value="missing" disabled={matching.length===withLogo}>Fără logo ({matching.length-withLogo})</option>
        </select>
      </div>
      <nav aria-label="Mărci din catalog">
        {!visible.length && <p className="taxonomy-empty">{brands.length ? "Nicio marcă pentru filtrele alese." : "Catalogul nu are mărci."}</p>}
        <ul>{visible.map(brand => {
          const count = counts[brand.id];
          const query = new URLSearchParams({ brandId: brand.id });
          if (term.trim()) query.set("brandSearch", term.trim());
          return <li className="taxonomy-tree-row" key={brand.id} data-selected={brand.id === selected || undefined}>
            <Link href={path + "?" + query.toString()} scroll={false} prefetch={false} onClick={() => setOpen(false)}
              aria-current={selected === brand.id ? "page" : undefined}>
              <BrandLogo {...brand} /><span className="brand-list-name">{brand.name}</span>
              {brand.isDemo && <small className="demo-tag">Demo</small>}
              {count && <small className="taxonomy-count" title="Produse asociate mărcii"
                aria-label={`${count.more ? "Peste " : ""}${count.value} produse asociate`}>{countLabel(count)}</small>}
            </Link>
          </li>;
        })}</ul>
      </nav>
    </div>
  </aside>;
}

export function NewBrandName({ brands }: { brands: string[] }) {
  const [name, setName] = useState("");
  const key = normalize(name);
  const suggestions = key.length > 1 ? brands.filter(item => normalize(item).includes(key)).slice(0, 5) : [];
  return <>
    <label>Nume marcă<input name="name" maxLength={120} required value={name} onChange={event => setName(event.target.value)} /></label>
    {suggestions.length > 0 && <div className="brand-suggestions" role="status">
      <strong>Mărci cu nume asemănător</strong>
      <ul>{suggestions.map((item, index) => <li key={index}>{item}</li>)}</ul>
    </div>}
  </>;
}
