"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarClock, CircleCheck, CircleAlert, Package, Send } from "lucide-react";
import { ValueList } from "../../components/management";
import { changeProductPublication } from "./actions";
import { VariantDialog } from "./variant-dialog";
import type { Product, Workspace } from "./types";

export const publicationLabels: Record<Workspace["publication"]["status"], string> = {
  draft: "Ciornă", published: "Publicat", unpublished: "Retras",
};
export type PublicationAction = "publish" | "unpublish";

export function PublicationCard({ product, data, site, canPublish, editing, open }: {
  product: Product; data: Workspace; site: string; canPublish: boolean; editing: boolean;
  open: (action: PublicationAction) => void;
}) {
  const { publication } = data;
  const published = publication.status === "published";
  return <section className="pim-card seo-publication">
    <header className="seo-card-heading">
      <div className="seo-heading"><span className="seo-icon"><Package size={20} /></span><div>
        <h2>Publicare pe website</h2>
        <p>Starea produsului în catalogul canonic EST BIKE.</p>
      </div></div>
    </header>
    <div className="seo-publication-status">
      <div>
        <strong>Stare publicare <span className="seo-status" data-published={published}>{publicationLabels[publication.status]}</span></strong>
        <p>{product.isDemo ? "Înregistrare demonstrativă locală." : published ? "Publicat în catalogul API. Pagina de magazin este confirmată separat." :
          "Produsul este inactiv în catalogul public canonic."}</p>
      </div>
      {canPublish && <button type="button" className={published ? "seo-withdraw" : "seo-publish"} disabled={editing} onClick={() => open(published ? "unpublish" : "publish")}>
        {published ? "Retrage de la publicare" : <><Send size={16} /> Publică produsul</>}
      </button>}
    </div>
    {data.preview && <a className="seo-local-link" href={site + data.seo.path} target="_blank" rel="noreferrer">
      Deschide pagina demonstrativă locală <ArrowUpRight size={14} />
    </a>}
    {editing && canPublish && <p className="seo-help">Salvează sau anulează modificările SEO înainte de a modifica publicarea.</p>}
    <div className="seo-readiness" data-blocked={Boolean(publication.blocker)}>
      {publication.blocker ? <CircleAlert size={20} /> : <CircleCheck size={20} />}
      <div>
        <strong>Condiția verificată de API</strong>
        <p>{publication.blocker
          ? "Adaugă cel puțin un SKU înainte de publicare."
          : `Îndeplinită. ${publication.skuCount} ${publication.skuCount === 1 ? "SKU înregistrat" : "SKU-uri înregistrate"}.`}</p>
        <p className="seo-help">Condiția de publicare verifică existența unui SKU.</p>
      </div>
      <Link className="pim-button" href={"/operatiuni/produse/" + product.id + "?tab=sku"}>Variante SKU</Link>
    </div>
  </section>;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Bucharest" }).format(new Date(date));
}

export function PublicationHistory({ data, productId }: { data: Workspace["publication"]; productId: string }) {
  return <section className="pim-card seo-history">
    <h2 className="seo-heading"><CalendarClock size={19} /> Istoric publicare</h2>
    {data.history === null ? <p>Istoricul este disponibil conturilor cu acces la administrarea produselor.</p> :
      data.history.length ? <ul>{data.history.map(row =>
        <li key={row.action + row.at + row.actor}>
          <strong>{row.action === "catalogue.product.publish" ? "Publicat în catalog" : "Retras din catalog"}</strong>
          <span>{row.actor} · <time dateTime={row.at}>{formatDate(row.at)}</time></span>
        </li>)}</ul> : <p>Nicio schimbare de publicare înregistrată.</p>}
    {data.publishedAt && <p>Publicare curentă <time dateTime={data.publishedAt}>{formatDate(data.publishedAt)}</time></p>}
    {data.history !== null && <Link href={"/operatiuni/produse/" + productId + "?tab=istoric"}>Deschide istoricul produsului</Link>}
  </section>;
}

export function PublicationDialog({ product, data, action, close, saved }: {
  product: Product; data: Workspace; action: PublicationAction; close: () => void; saved: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const publishing = action === "publish";
  const title = publishing ? "Publică produsul" : "Retrage de la publicare";
  const blocked = publishing && Boolean(data.publication.blocker);
  const dismiss = () => { if (!busy) close(); };
  async function confirm() {
    if (busy || blocked) return;
    setBusy(true);
    setError("");
    const result = await changeProductPublication(product.id, action, product.version);
    if (result.ok) {
      close();
      saved(publishing ? "Produsul a fost publicat în catalog." : "Produsul a fost retras din catalog.");
    } else {
      setError(result.message);
      setBusy(false);
    }
  }
  return <VariantDialog title={title} close={dismiss}>
    <div className="seo-dialog">
      <h3>{product.name}</h3>
      <ValueList fields={[
        ["Stare actuală", publicationLabels[data.publication.status]],
        ["După confirmare", publishing ? "Publicat" : "Retras"],
        ["Mediu", "Catalog API local"],
        ["URL de producție prevăzut", data.seo.canonicalUrl],
      ]} />
      {product.isDemo && <p className="demo-tag">Date demonstrative. Operațiunea afectează catalogul API local.</p>}
      {publishing ? <p>Publicarea în catalog este confirmată de API. Afișarea în magazin și indexarea depind de integrarea WEB.</p> :
        <p>Retragerea scoate produsul din catalogul public canonic și păstrează codurile SKU, galeria, asocierile și istoricul.</p>}
      {blocked && <p className="pim-save-feedback" data-kind="error" role="alert">Adaugă cel puțin un SKU înainte de publicare.</p>}
      {error && <p className="pim-save-feedback" data-kind="error" role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={busy} onClick={dismiss}>Anulează</button>
        <button type="button" className="pim-primary" onClick={confirm} disabled={busy || blocked}>
          {busy ? "Se procesează…" : publishing ? "Confirmă publicarea" : "Confirmă retragerea"}
        </button>
      </footer>
    </div>
  </VariantDialog>;
}
