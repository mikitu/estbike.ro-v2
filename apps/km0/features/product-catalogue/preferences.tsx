"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, ChevronDown } from "lucide-react";
import { VariantDialog } from "../product-workspace/variant-dialog";
import { catalogueHref, catalogueView, preferenceFilters, type CatalogueQuery } from "./model";
import { saveCataloguePreferences } from "./actions";
import type { Preferences, SavedPreferences } from "./contracts";

type SavedView = NonNullable<Preferences["views"]>[number];
type Context = { preferences: Preferences; write: (value: Preferences) => void; current: CatalogueQuery; error: string };
const context = createContext<Context | null>(null);

export function CataloguePreferences({ initial, current, bare, canStock, canSupplier, children }: {
  initial: SavedPreferences; current: CatalogueQuery; bare: boolean; canStock: boolean; canSupplier: boolean; children: ReactNode;
}) {
  const router = useRouter();
  const saved = useRef(initial);
  const queue = useRef(Promise.resolve());
  const newest = useRef(0);
  const [preferences, setPreferences] = useState(() => {
    const config = initial.configuration;
    const view = bare ? config.views?.find(item => item.id === config.defaultView) : undefined;
    const mode = catalogueView(view?.filters.view);
    return view && (mode === "produse" || mode === "variante")
      ? { ...config, columns: { ...config.columns, [mode]: view.columns } }
      : config;
  });
  const [error, setError] = useState("");
  const defaultView = preferences.views?.find(view => view.id === preferences.defaultView);
  const defaultHref = defaultView && catalogueHref({
    ...defaultView.filters, supplierId: canSupplier ? defaultView.filters.supplierId : undefined, stock: canStock ? defaultView.filters.stock : undefined,
  });
  useEffect(() => {
    if (bare && defaultHref) router.replace(defaultHref, { scroll: false });
  }, [bare, defaultHref, router]);

  function write(value: Preferences) {
    const revision = ++newest.current;
    setPreferences(value);
    setError("");
    queue.current = queue.current.then(async () => {
      // Discard intermediate render preferences while a prior update is being confirmed.
      if (revision !== newest.current) return;
      const result = await saveCataloguePreferences(saved.current.revision, value);
      if (result.ok) saved.current = result.data;
      else {
        if (result.current) saved.current = result.current;
        if (revision === newest.current) {
          setPreferences(saved.current.configuration);
          setError(result.message);
        }
      }
    }).catch(() => {
      if (revision === newest.current) {
        setPreferences(saved.current.configuration);
        setError("Preferințele nu au putut fi salvate.");
      }
    });
  }

  const permitted = { ...preferences, views: preferences.views?.map(view => ({ ...view, filters: {
    ...view.filters, supplierId: canSupplier ? view.filters.supplierId : undefined, stock: canStock ? view.filters.stock : undefined,
  } })) };
  return <context.Provider value={{ preferences: permitted, write, current, error }}>{children}</context.Provider>;
}

export function useCataloguePreferences() {
  return useContext(context)!;
}

export function SavedCatalogueViews() {
  const router = useRouter();
  const { preferences, write, current, error } = useCataloguePreferences();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const views = preferences.views ?? [];
  const selected = views.find(view => view.id === target);
  const view = catalogueView(current.view);
  const snapshot = { filters: preferenceFilters(current), columns: view === "produse" || view === "variante" ? preferences.columns?.[view] : undefined };
  const validName = name.trim().length > 0;
  const close = () => setOpen(false);

  function editViews(next: SavedView[]) {
    write({ ...preferences, views: next, defaultView: next.some(item => item.id === preferences.defaultView) ? preferences.defaultView : undefined });
  }

  function create(proposed: string, filters: SavedView["filters"], columns?: string[]) {
    const id = crypto.randomUUID();
    const saved = { id, name: proposed.trim().slice(0, 60), filters, columns };
    editViews([...views, saved]);
    setTarget(id);
    setName(saved.name);
  }

  return <>
    <button type="button" className="km0-action" onClick={() => setOpen(true)}>
      <Bookmark size={16} aria-hidden="true" />Vizualizări salvate<ChevronDown size={14} aria-hidden="true" />
    </button>
    {open && <VariantDialog title="Vizualizări salvate" close={close}>
      <div className="catalogue-dialog">
        <p className="taxonomy-soft">Preferințe personale ale contului. Se păstrează filtrele, ordinea de sortare, coloanele și dimensiunea paginii.</p>
        <div className="catalogue-dialog-actions">
          {[["Toate produsele", { limit: 25 }], ["Publicate", { status: "published" }], ["Ciorne", { status: "draft" }],
            ["Fără fotografie", { view: "completitudine", issue: "missing-photo" }], ["Fără GTIN", { view: "variante", gtin: "missing" }]].map(([label, filters]) =>
            <button className="km0-action" type="button" key={String(label)} onClick={() => {
              router.push(catalogueHref(filters as Record<string, string | number>));
              close();
            }}>{String(label)}</button>)}
        </div>
        {error && <p role="alert">{error}</p>}
        <label>Vizualizare<select aria-label="Vizualizare" value={target} onChange={event => {
          setTarget(event.target.value);
          setName(views.find(item => item.id === event.target.value)?.name ?? "");
        }}>
          <option value="">Creează o vizualizare</option>
          {views.map(item => <option key={item.id} value={item.id}>{item.name}{preferences.defaultView === item.id ? " · implicită" : ""}</option>)}
        </select></label>
        <label>Nume<input value={name} onChange={event => setName(event.target.value)} maxLength={60} /></label>
        <div className="catalogue-dialog-actions">
          <button type="button" className="km0-action action-button" disabled={!validName || views.length >= 20}
            onClick={() => create(name, snapshot.filters, snapshot.columns)}>Salvează vizualizarea curentă</button>
          {selected && <>
            <button type="button" className="km0-action" onClick={() => {
              const tab = catalogueView(selected.filters.view);
              if (tab === "produse" || tab === "variante") write({ ...preferences, columns: { ...preferences.columns, [tab]: selected.columns } });
              router.push(catalogueHref(selected.filters));
              close();
            }}>Deschide</button>
            <button type="button" className="km0-action" disabled={!validName}
              onClick={() => editViews(views.map(item => item.id === target ? { ...item, name: name.trim() } : item))}>Redenumește</button>
            <button type="button" className="km0-action"
              onClick={() => editViews(views.map(item => item.id === target ? { ...item, ...snapshot } : item))}>Actualizează din catalog</button>
            <button type="button" className="km0-action" disabled={views.length >= 20}
              onClick={() => create(selected.name + " · copie", selected.filters, selected.columns)}>Duplică</button>
            <button type="button" className="km0-action" onClick={() => write({ ...preferences,
              defaultView: preferences.defaultView === target ? undefined : target })}>
              {preferences.defaultView === target ? "Elimină ca implicită" : "Setează ca implicită"}
            </button>
            <button type="button" className="km0-action" data-destructive onClick={() => {
              if (!window.confirm("Ștergi vizualizarea „" + selected.name + "”?")) return;
              editViews(views.filter(item => item.id !== target));
              setTarget("");
              setName("");
            }}>Șterge vizualizarea</button>
          </>}
        </div>
      </div>
    </VariantDialog>}
  </>;
}
