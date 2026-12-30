"use client";

import { Download, Link2, ListFilter, Pencil, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { IconAction } from "../../components/actions";
import { SearchInput } from "../../components/search-input";
import { VariantDialog } from "../product-workspace/variant-dialog";
import { executeCatalogueBulk, exportCatalogue, linkCatalogueSupplier, patchCatalogueIdentity, previewCatalogueBulk, verifyCatalogueSmartBill } from "./actions";
import type { BulkInput, ExportInput } from "./contracts";
import { universes } from "./model";

export function CatalogueExport({ input, allowed, compact }: { input: ExportInput; allowed: boolean; compact?: boolean }) {
  const [open, show] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  if (!allowed) return compact ? null : <button type="button" className="km0-action" title="Necesită permisiunea de export" disabled>
    <Download size={16} aria-hidden="true" />Exportă
  </button>;
  return <>
    <button type="button" className="km0-action" onClick={() => { setMessage(""); show(true); }}>
      <Download size={16} aria-hidden="true" />{input.scope === "page" ? "Exportă" : "Exportă selecția"}
    </button>
    {open && <VariantDialog title="Exportă catalogul" close={() => { if (!pending) show(false); }}>
      <div className="catalogue-dialog">
        <p>{input.scope === "page" ? "Pagina curentă, cu filtrele și sortarea active." : `${input.ids?.length ?? 0} înregistrări selectate explicit.`}</p>
        <p className="taxonomy-soft">Format CSV. La importul într-o foaie de calcul, păstrează coloana GTIN ca text.</p>
        {message && <p role="alert">{message}</p>}
        <button type="button" className="km0-action action-button" disabled={pending} onClick={() => start(async () => {
          const result = await exportCatalogue(input);
          if (!result.ok) return setMessage(result.message);
          const url = URL.createObjectURL(new Blob([result.data.csv], { type: "text/csv;charset=utf-8" }));
          const link = document.createElement("a");
          link.href = url;
          link.download = result.data.filename;
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 3000);
          show(false);
        })}>{pending ? "Se pregătește…" : "Descarcă CSV"}</button>
      </div>
    </VariantDialog>}
  </>;
}

type Choice = { id: string; name: string };
type BulkChange = BulkInput["change"];
export type BulkOptions = { manage: boolean; publish: boolean; categories: Choice[]; brands: Choice[] };
export const bulkLabels = {
  category: "Schimbă categoria", brand: "Schimbă marca", universes: "Înlocuiește universurile",
  publish: "Publică", unpublish: "Retrage de la publicare",
} as const;

export function CatalogueBulkDialog({ targets, options, convert, close, completed }: {
  targets: BulkInput["targets"]; options: BulkOptions; convert?: { category: boolean; brand: boolean; productName?: string }; close: () => void; completed: (count: number) => void;
}) {
  const [type, pick] = useState<BulkChange["type"]>(convert ? "convertDemo" : options.manage ? "category" : "publish");
  const [review, setReview] = useState<{ input: BulkInput & { requestId: string }; items: { id: string; name: string; issue: string | null }[]; eligible: boolean }>();
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const single = convert?.productName;
  const title = single ? "Transformă în produs real" : convert ? "Transformă în produse reale" : "Operațiune în masă";
  return <VariantDialog title={title} close={() => { if (!pending) close(); }}>
    <form className="catalogue-dialog" onChange={() => { setReview(undefined); setMessage(""); }} onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      const change = type === "convertDemo" ? {
        type, categoryId: String(data.get("categoryId") ?? "") || undefined, brandId: String(data.get("brandId") ?? "") || undefined,
      } as const : type === "category" ? { type, categoryId: String(data.get("target")) } as const :
        type === "brand" ? { type, brandId: String(data.get("target")) } as const :
        type === "universes" ? { type, universeIds: (Object.keys(universes) as (keyof typeof universes)[]).filter(id => data.getAll("universes").includes(id)) } as const :
        { type };
      start(async () => {
        if (review?.eligible) {
          const result = await executeCatalogueBulk(review.input);
          if (!result.ok) return setMessage(result.message);
          completed(result.data.count);
        } else {
          const result = await previewCatalogueBulk({ targets, change });
          if (!result.ok) return setMessage(result.message);
          setReview({ input: { targets, change, requestId: result.data.previewId ?? "" }, ...result.data });
        }
      });
    }}>
      {single ? <strong>{single}</strong> : <p>{targets.length === 1 ? "Un produs selectat." : targets.length + " produse selectate."}</p>}
      {convert ? <>
        {single ? <p>Produsul și variantele sale devin reale. Codurile SKU se păstrează. Prețurile și stocurile demo se elimină, iar produsul va fi nepublicat. Conversia este definitivă.</p>
          : <p>Produsele și variantele devin reale. Se păstrează codurile SKU și se elimină prețurile și stocurile demo. Produsele rămân nepublicate. Conversia este definitivă.</p>}
        {!single && (convert.category || convert.brand) && <p>Înlocuirile se aplică doar mărcilor și categoriilor demo din selecție.</p>}
        {convert.category && <label>Categorie reală<select required name="categoryId" disabled={pending} defaultValue="">
          <option value="" disabled>Alege categoria</option>
          {options.categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>}
        {convert.brand && <label>Marcă reală<select required name="brandId" disabled={pending} defaultValue="">
          <option value="" disabled>Alege marca</option>
          {options.brands.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>}
      </> : <label>Operațiune<select name="operation" aria-label="Operațiune" disabled={pending} value={type} onChange={event => pick(event.target.value as BulkChange["type"])}>
        {Object.entries(bulkLabels).filter(([key]) => key === "publish" || key === "unpublish" ? options.publish : options.manage)
          .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>}
      {(type === "brand" || type === "category") && <label>{type === "brand" ? "Marcă nouă" : "Categorie nouă"}
        <select name="target" key={type} disabled={pending} required defaultValue=""><option value="" disabled>Alege destinația</option>
          {(type === "brand" ? options.brands : options.categories).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>}
      {type === "universes" && <fieldset disabled={pending}><legend>Universurile noi</legend>
        {Object.entries(universes).map(([id, label]) => <label className="check-field" key={id}><input type="checkbox" name="universes" value={id} />{label}</label>)}
      </fieldset>}
      {type === "category" && <p className="taxonomy-soft">Specificațiile existente se păstrează. Verifică atributele aplicabile noii categorii după schimbare.</p>}
      {review && <section className="catalogue-preview"><h3>Impact verificat de API</h3>
        {!single && <p>{review.eligible ? "Toate produsele sunt eligibile. Confirmarea aplică schimbarea într-o singură tranzacție." : "Selecția conține produse care blochează operațiunea."}</p>}
        <ul>{review.items.map(item => <li key={item.id}>{item.name} · {item.issue ?? "Eligibil"}</li>)}</ul>
      </section>}
      {message && <p role="alert">{message}</p>}
      <div className="catalogue-dialog-actions">
        <button type="button" className="km0-action" disabled={pending} onClick={close}>Anulează</button>
        <button type="submit" className="km0-action action-button" disabled={pending || Boolean(review && !review.eligible)}>
          {pending ? "Se verifică…" : review?.eligible ? (convert ? "Confirmă conversia" : "Confirmă operațiunea") : "Verifică impactul"}
        </button>
      </div>
    </form>
  </VariantDialog>;
}

export function EditIdentity({ variant }: { variant: { id: string; sku: string; gtin: string | null; mpn: string | null; version: number } }) {
  const router = useRouter();
  const [open, show] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return <>
    <IconAction label={"Editează GTIN și MPN pentru " + variant.sku} onClick={() => { show(true); setMessage(""); }}><Pencil size={15} aria-hidden="true" /></IconAction>
    {open && <VariantDialog title="Identificatorii variantei" close={() => { if (!pending) show(false); }}>
      <form className="catalogue-dialog" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const gtin = String(data.get("gtin")).trim() || null;
        const mpn = String(data.get("mpn")).trim() || null;
        start(async () => {
          const result = await patchCatalogueIdentity(variant.id, { gtin, mpn, expectedVersion: variant.version });
          if (!result.ok) return setMessage(result.message);
          show(false);
          router.refresh();
        });
      }}>
        <p>SKU {variant.sku}</p>
        <label>EAN / GTIN<input name="gtin" type="text" inputMode="numeric" pattern="[0-9]{8}|[0-9]{12,14}" maxLength={14} defaultValue={variant.gtin ?? ""} disabled={pending} /></label>
        <label>MPN variantă<input name="mpn" maxLength={120} defaultValue={variant.mpn ?? ""} disabled={pending} /></label>
        {message && <p role="alert">{message}</p>}
        <button className="km0-action action-button" disabled={pending}>{pending ? "Se salvează…" : "Salvează identificatorii"}</button>
      </form>
    </VariantDialog>}
  </>;
}

function narrowView() {
  return window.matchMedia("(max-width: 900px)");
}
function observeWidth(callback: () => void) {
  const query = narrowView();
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function CatalogueSearch({ label, query }: { label: string; query: string }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const field = input.current;
    if (field && document.activeElement !== field) field.value = query;
  }, [query]);
  return <SearchInput ref={input} name="q" label={label} defaultValue={query} maxLength={120}
    placeholder="Produs, EAN, SKU, MPN sau cod…" />;
}

export function CatalogueFilterPanel({ children }: { children: ReactNode }) {
  const narrow = useSyncExternalStore(observeWidth, () => narrowView().matches, () => false);
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  function close() {
    const search = content.current?.querySelector<HTMLInputElement>('input[type="search"]');
    if (search && search.value !== search.defaultValue) search.form?.requestSubmit();
    setOpen(false);
  }
  if (!narrow) return <aside className="table-card catalogue-section catalogue-filters"><h2>Filtre catalog</h2>{children}</aside>;
  return <div>
    <button className="km0-action" onClick={() => setOpen(true)} type="button"><ListFilter size={16} aria-hidden="true" />Filtre catalog</button>
    {open && <VariantDialog title="Filtre catalog" close={close}>
      <div ref={content} className="catalogue-dialog">{children}<button className="km0-action" type="button" onClick={close}>Vezi rezultatele</button></div>
    </VariantDialog>}
  </div>;
}

export function LinkCatalogueSupplier({ variant, suppliers }: { variant: { id: string; sku: string; version: number }; suppliers: Choice[] }) {
  const router = useRouter();
  const [open, show] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return <>
    <IconAction label={"Asociază furnizor pentru " + variant.sku} onClick={() => { show(true); setMessage(""); }}><Link2 size={15} aria-hidden="true" /></IconAction>
    {open && <VariantDialog title="Asociază furnizor" close={() => { if (!pending) show(false); }}>
      <form className="catalogue-dialog" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        start(async () => {
          const result = await linkCatalogueSupplier(variant.id, { supplierId: String(data.get("supplierId")),
            supplierSku: String(data.get("sku")).trim() || null, supplierReference: String(data.get("reference")).trim() || null, expectedVersion: variant.version });
          if (!result.ok) return setMessage(result.message);
          show(false);
          router.refresh();
        });
      }}>
        <p>SKU intern {variant.sku}</p>
        <label>Furnizor<select name="supplierId" defaultValue="" required disabled={pending}><option value="" disabled>Alege furnizorul</option>
          {suppliers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>SKU furnizor<input name="sku" maxLength={120} disabled={pending} /></label>
        <label>Referință furnizor<input name="reference" maxLength={120} disabled={pending} /></label>
        <p className="taxonomy-soft">Salvarea creează asocierea sau înlocuiește identificatorii existenți ai acestui furnizor pentru varianta selectată.</p>
        {message && <p role="alert">{message}</p>}
        <button className="km0-action action-button" disabled={pending}>{pending ? "Se salvează…" : "Salvează asocierea"}</button>
      </form>
    </VariantDialog>}
  </>;
}

export function VerifySmartBill({ id, sku, version }: { id: string; sku: string; version: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  return <>
    <IconAction label={"Verifică asocierea SmartBill pentru " + sku} disabled={pending} onClick={() => {
      setMessage("");
      start(async () => {
        const result = await verifyCatalogueSmartBill(id, version);
        if (!result.ok) return setMessage(result.message);
        router.refresh();
      });
    }}><RefreshCw size={15} aria-hidden="true" /></IconAction>
    {message && <small role="alert">{message}</small>}
  </>;
}
