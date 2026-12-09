"use client";

import { PaginationControls } from "../../components/pagination";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { chooseProducts } from "./actions";
import { MerchandisingCard } from "./merchandising-card";
import { VariantDialog } from "./variant-dialog";
import { availability, universes, type Card, type Directory, type Product } from "./types";

type Query = Parameters<typeof chooseProducts>[1];
type Props = {
  product: Product; group: string; existing: Card[]; other: Card[]; site: string;
  brands: Directory[]; categories: Directory[]; close: () => void; apply: (cards: Card[]) => void;
};
const pageSize = 20;
const maxRelations = 100;

export function MerchandisingSelector({ product, group, existing, other, site, brands, categories, close, apply }: Props) {
  const [query, setQuery] = useState<Query>({ offset: 0 });
  const [rows, setRows] = useState<Card[]>([]);
  const [more, setMore] = useState(false);
  const [selection, setSelection] = useState<Card[]>([]);
  const [review, setReview] = useState(false);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [revision, reload] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const data = await chooseProducts(product.id, query);
        if (active) { setRows(data.items); setMore(data.hasMore); setStatus("ready"); }
      } catch {
        if (active) { setRows([]); setMore(false); setStatus("error"); }
      }
    }, query.q ? 220 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [product.id, query, revision]);
  const remaining = maxRelations - existing.length;
  const offset = query.offset ?? 0;
  function filter(fields: Partial<Query>) {
    setStatus("loading");
    setQuery(current => ({ ...current, offset: 0, ...fields }));
  }
  const dismiss = () => {
    if (!selection.length || confirm("Renunți la selecția de produse?")) close();
  };
  function toggle(card: Card, saved: boolean) {
    setSelection(items => saved ? items.filter(item => item.key !== card.key) : [...items, card]);
  }
  return <VariantDialog wide title={review ? "Confirmă produsele selectate" : "Adaugă produse"} close={dismiss}>
    <div className="merch-dialog">
      <p><strong>{group}</strong> · {product.name}</p>
      {review ? <>
        <div className="merch-review" role="list">{selection.map(card => <span role="listitem" key={card.key}>{card.name}</span>)}</div>
        <p>Produsele sunt adăugate la sfârșitul grupului. Apasă „Salvează modificările” în fișa produsului pentru a păstra selecția și ordinea.</p>
      </> : <>
        <div className="merch-filters">
          <label><span><Search size={14} /> Caută după nume sau cod</span><input type="search" value={query.q ?? ""} maxLength={120}
            onChange={event => filter({ q: event.target.value })} /></label>
          <label>Marcă<select value={query.brandId ?? ""} onChange={event => filter({ brandId: event.target.value || undefined })}>
            <option value="">Toate mărcile</option>{brands.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Categorie<select value={query.categoryId ?? ""} onChange={event => filter({ categoryId: event.target.value || undefined })}>
            <option value="">Toate categoriile</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Subcategorie<input value={query.subcategory ?? ""} maxLength={120} onChange={event => filter({ subcategory: event.target.value || undefined })} /></label>
          <label>Univers<select value={query.universe ?? ""} onChange={event => filter({ universe: event.target.value || undefined })}>
            <option value="">Toate universurile</option>{Object.entries(universes).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>Publicare<select value={query.publication ?? ""} onChange={event => filter({ publication: (event.target.value || undefined) as Query["publication"] })}>
            <option value="">Toate stările</option><option value="published">Publicat</option><option value="draft">Ciornă</option></select></label>
          <label>Disponibilitate<select value={query.availability ?? ""} onChange={event => filter({ availability: (event.target.value || undefined) as Query["availability"] })}>
            <option value="">Orice disponibilitate</option>{Object.entries(availability).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            <option value="unknown">Necunoscută</option></select></label>
        </div>
        <div className="merch-dialog-tools">
          <button type="button" onClick={() => filter({ categoryId: product.categoryId })}>Aceeași categorie</button>
          {product.brandId && <button type="button" onClick={() => filter({ brandId: product.brandId ?? undefined })}>Aceeași marcă</button>}
          {product.storefront.universeIds.length === 1 && <button type="button" onClick={() => filter({ universe: product.storefront.universeIds[0] })}>Același univers</button>}
        </div>
        {status === "loading" && <p role="status">Se încarcă produsele…</p>}
        {status === "error" && <p role="alert">Catalogul nu a răspuns. <button type="button" onClick={() => { setStatus("loading"); reload(value => value + 1); }}>Reîncearcă</button></p>}
        {status === "ready" && !rows.length && <p>Nu am găsit produse pentru filtrele alese.</p>}
        <div className="merch-results" aria-busy={status === "loading"}>
          {rows.map(card => {
            const exists = existing.some(item => item.key === card.key);
            const checked = selection.some(item => item.key === card.key);
            const elsewhere = other.some(item => item.key === card.key);
            return <label className="merch-result" key={card.key}>
              <input type="checkbox" aria-label={"Selectează " + card.name} checked={exists || checked}
                disabled={exists || card.id === product.id || status !== "ready" || (!checked && selection.length >= remaining)}
                onChange={() => toggle(card, checked)} />
              <MerchandisingCard card={card} site={site} detailed />
              {(exists || elsewhere) && <span className="merch-result-note">{exists ? "Deja asociat" : "Asociat în celălalt grup"}</span>}
            </label>;
          })}
        </div>
        <PaginationControls compact label="Paginarea produselor pentru asociere" busy={status === "loading"} error={status === "error"}
          page={{ offset, limit: pageSize, count: status === "ready" ? rows.length : undefined, hasMore: more }}
          onChange={({ offset }) => filter({ offset })} />
      </>}
      <footer className="merch-dialog-tools">
        <strong aria-live="polite">Selectate {selection.length}</strong>
        {review ? <>
          <button type="button" onClick={() => setReview(false)}>Înapoi</button>
          <button className="pim-primary" type="button" onClick={() => { apply(selection); close(); }}>Adaugă în grup</button>
        </> : <>
          <button type="button" onClick={dismiss}>Anulează</button>
          <button className="pim-primary" type="button" disabled={!selection.length} onClick={() => setReview(true)}>Verifică selecția</button>
        </>}
      </footer>
    </div>
  </VariantDialog>;
}
