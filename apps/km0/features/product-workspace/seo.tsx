"use client";

import { useId, useState, type FormEvent } from "react";
import {
  CircleAlert, CircleCheck, ExternalLink, Globe, Link2, Monitor, Search, Share2, Smartphone,
} from "lucide-react";
import { ValueList } from "../../components/management";
import { saveSection } from "./actions";
import { MediaImage } from "./media-image";
import { PublicationCard, PublicationHistory, type PublicationAction } from "./publication";
import type { Product, Workspace } from "./types";
import "./seo.css";

type Settings = Workspace["seo"]["settings"];
type Field = "title" | "description" | "socialTitle" | "socialDescription";
type Props = {
  product: Product; data: Workspace; site: string; canEdit: boolean; canPublish: boolean;
  mark: (dirty: boolean) => void; saved: (message: string) => void;
  openPublication: (action: PublicationAction) => void;
};

function EditableText({ label, value, automatic, max, guide, editing, multiline, change }: {
  label: string; value: string | null; automatic: string; max: number; guide?: number;
  editing: boolean; multiline?: boolean; change: (value: string | null) => void;
}) {
  const id = useId();
  const effective = value ?? automatic;
  const locked = !editing || value === null;
  const props = { id, value: effective, readOnly: locked, maxLength: max, required: !locked,
    onChange: (event: { target: { value: string } }) => change(event.target.value) };
  return <div className="seo-field">
    <div className="seo-field-heading"><label htmlFor={id}>{label}</label>
      <small>{effective.length}{guide && " / " + guide} caractere</small></div>
    {multiline ? <textarea {...props} rows={3} /> : <input {...props} />}
    <div className="seo-field-tools">
      <span className="seo-mode">{value === null ? "Automat" : "Personalizat"}</span>
      {editing && <button className="seo-text-button" type="button" onClick={() => change(value === null ? automatic.slice(0, max) : null)}>
        {value === null ? "Personalizează " + label.toLocaleLowerCase("ro") : "Revino la valoarea automată"}
      </button>}
    </div>
  </div>;
}

export function SeoWorkspace({ product, data, site, canEdit, canPublish, mark, saved, openPublication }: Props) {
  const [settings, setSettings] = useState(data.seo.settings);
  const [slug, setSlug] = useState(product.slug);
  const [editSlug, showSlug] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { seo, publication } = data;
  const dirty = changed(settings, slug);
  const title = settings.title ?? seo.automatic.title;
  const description = settings.description ?? seo.automatic.description;
  const socialTitle = settings.socialTitle ?? title;
  const socialDescription = settings.socialDescription ?? description;
  const image = settings.socialImage ?? seo.automatic.image;
  const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 100;
  const publicUrl = validSlug ? new URL("/produse/" + slug, seo.publicOrigin).href : seo.canonicalUrl;
  const urlDisplay = new URL(publicUrl);
  const nextContent = dirty ? "Previzualizare cu modificări nesalvate" : "Previzualizare a configurației salvate";
  function changed(value: Settings, nextSlug: string) {
    return Object.keys(value).some(key => value[key as keyof Settings] !== seo.settings[key as keyof Settings]) || nextSlug !== product.slug;
  }
  function patch(partial: Partial<Settings>) {
    const next = { ...settings, ...partial };
    setSettings(next);
    mark(changed(next, slug));
    setError("");
  }
  function pathChange(value: string) {
    setSlug(value);
    mark(changed(settings, value));
    setError("");
  }
  function reset() {
    setSettings(seo.settings);
    setSlug(product.slug);
    showSlug(false);
    setError("");
    mark(false);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty || !canEdit || busy) return;
    if (!validSlug) { setError("Folosește litere mici, cifre și cratime pentru identificatorul URL."); return; }
    const overrides = { ...settings };
    const fields: Field[] = ["title", "description", "socialTitle", "socialDescription"];
    for (const field of fields) {
      if (overrides[field] !== null) {
        const value = overrides[field].trim();
        if (!value) { setError("Completează câmpurile personalizate sau revino la valoarea automată."); return; }
        overrides[field] = value;
      }
    }
    if (slug !== product.slug && !confirm("Salvezi noul URL al ciornei? Orice link local către adresa anterioară va trebui actualizat.")) return;
    setBusy(true);
    setError("");
    const result = await saveSection(product.id, { section: "seo", expectedVersion: product.version, overrides,
      ...(slug !== product.slug && { slug }) });
    if (result.ok) {
      mark(false);
      saved("Configurația SEO a fost salvată.");
    } else {
      setError(result.message);
      setBusy(false);
    }
  }
  const indexingPlan = settings.allowIndexing && publication.status === "published" && !product.isDemo;
  return <div className="seo-workspace">
    <section className="pim-card seo-intro">
      <div className="seo-heading"><span className="seo-icon"><Search size={27} /></span><div>
        <h2>SEO și publicare</h2>
        <p>Configurează metadatele produsului și gestionează publicarea în catalog.</p>
      </div></div>
    </section>
    <div className="seo-columns">
      <div className="seo-column">
        <form className="pim-card seo-form" onSubmit={save}>
          <h2 className="seo-heading"><Search size={20} /> Conținut SEO</h2>
          <fieldset disabled={busy}>
            <EditableText label="Titlu SEO" value={settings.title} automatic={seo.automatic.title} max={160} guide={60}
              editing={canEdit} change={value => patch({ title: value })} />
            <EditableText label="Descriere meta" value={settings.description} automatic={seo.automatic.description} max={500} guide={160}
              editing={canEdit} multiline change={value => patch({ description: value })} />
            <div className="seo-field">
              <div className="seo-field-heading"><label htmlFor="product-seo-slug">Identificator URL</label>
                {canEdit && publication.slugEditable && !editSlug &&
                  <button type="button" className="seo-text-button" onClick={() => showSlug(true)}>Schimbă URL-ul ciornei</button>}</div>
              <input id="product-seo-slug" value={slug} readOnly={!editSlug} required={editSlug} maxLength={100}
                pattern={editSlug ? "[a-z0-9]+(?:-[a-z0-9]+)*" : undefined} onChange={event => pathChange(event.target.value)} />
              <small className="seo-url"><Link2 size={15} /> {validSlug ? urlDisplay.pathname : seo.path}</small>
              <p className="seo-help">{publication.slugEditable
                ? "Identificatorul se generează la creare și se păstrează când schimbi numele."
                : "Adresa stabilită se păstrează. Schimbarea ei necesită un flux de redirecționare."}</p>
            </div>
            <label className="seo-index-toggle">
              <input type="checkbox" role="switch" checked={settings.allowIndexing} disabled={!canEdit}
                onChange={event => patch({ allowIndexing: event.target.checked })} />
              <span><strong>Indexare în motoarele de căutare</strong>
                <small>Preferință pentru pagina publică. Indexarea efectivă se verifică separat.</small></span>
            </label>
            <div className="seo-canonical">
              <strong>URL canonical</strong> <span className="seo-mode">Automat</span>
              <output>{publicUrl}</output>
              <p className="seo-help">Adresa prevăzută pentru domeniul public EST BIKE.</p>
            </div>
            <details className="seo-social-settings">
              <summary>Metadate pentru distribuire</summary>
              <div>
                <EditableText label="Titlu pentru distribuire" value={settings.socialTitle} automatic={title} max={160}
                  editing={canEdit} change={value => patch({ socialTitle: value })} />
                <EditableText label="Descriere pentru distribuire" value={settings.socialDescription} automatic={description} max={500}
                  editing={canEdit} multiline change={value => patch({ socialDescription: value })} />
                <label>Imagine pentru distribuire<select disabled={!canEdit} value={settings.socialImage ?? ""}
                  onChange={event => patch({ socialImage: event.target.value || null })}>
                  <option value="">Automat · fotografia principală</option>
                  {data.media.map((item, index) => <option value={item.src} key={item.src}>
                    {index + 1}. {item.caption || item.alt || data.uploads.find(upload => upload.src === item.src)?.filename || item.src.split("/").at(-1)}
                  </option>)}
                </select></label>
              </div>
            </details>
          </fieldset>
          {error && <p className="pim-save-feedback" data-kind="error" role="alert">{error}</p>}
          {canEdit && <footer>
            {dirty && <span>Modificări nesalvate</span>}
            <button type="button" disabled={(!dirty && !editSlug) || busy} onClick={reset}>Anulează</button>
            <button type="submit" className="pim-primary" disabled={!dirty || busy}>{busy ? "Se salvează…" : "Salvează SEO"}</button>
          </footer>}
        </form>
        <PublicationCard product={product} data={data} site={site} canPublish={canPublish}
          open={openPublication} editing={dirty || busy} />
      </div>
      <div className="seo-column">
        <section className="pim-card seo-preview">
          <header className="seo-card-heading">
            <h2 className="seo-heading"><Search size={19} /> Previzualizare în Google</h2>
            <div className="seo-preview-device" role="group" aria-label="Dimensiune previzualizare">
              <button type="button" aria-label="Desktop" aria-pressed={!mobile} onClick={() => setMobile(false)}><Monitor size={17} /></button>
              <button type="button" aria-label="Mobil" aria-pressed={mobile} onClick={() => setMobile(true)}><Smartphone size={17} /></button>
            </div>
          </header>
          <div className="seo-search-result" data-mobile={mobile}>
            <div className="seo-domain"><span><Globe size={16} /></span><div><strong>EST BIKE</strong><small>{urlDisplay.hostname} › produse › {validSlug ? slug : product.slug}</small></div></div>
            <strong className="seo-result-title">{title || "Titlu în lucru"}</strong>
            <p>{description || "Descriere indisponibilă"}</p>
          </div>
          <p className="seo-help">{nextContent}. Google poate afișa un fragment diferit.</p>
        </section>
        <section className="pim-card seo-check">
          <h2 className="seo-heading"><CircleCheck size={19} /> Verificare SEO</h2>
          <ul>
            <Advice positive={title.length >= 50 && title.length <= 60} text={title ? `Titlu SEO ${title.length} caractere · recomandare 50–60` : "Completează titlul SEO."} />
            <Advice positive={description.length >= 150 && description.length <= 160} text={description ? `Descriere meta ${description.length} caractere · recomandare 150–160` : "Completează descrierea produsului sau descrierea meta."} />
            <Advice positive={validSlug} text={validSlug ? "Identificator URL valid" : "Verifică formatul identificatorului URL."} />
            <Advice positive={Boolean(image)} text={image ? "Imagine disponibilă pentru distribuire" : "Adaugă o imagine în galerie pentru distribuire."} />
          </ul>
          <p className="seo-help">Recomandări editoriale independente de condiția de publicare.</p>
        </section>
        <section className="pim-card seo-indexing">
          <h2 className="seo-heading"><Globe size={19} /> Indexare și performanță</h2>
          <ValueList fields={[
            ["Preferință" + (dirty && settings.allowIndexing !== seo.settings.allowIndexing ? " nesalvată" : ""), settings.allowIndexing ? "Permisă" : "Prohibită"],
            ["Eligibilitate propusă", indexingPlan ? "Necesită confirmarea paginii publice" : "Neeligibil conform stării sau preferinței"],
            ["Robots propus", indexingPlan ? "index, follow" : "noindex, follow"],
            ["Stare efectivă", "Google Search Console neconfigurat"],
            ["Includere în sitemap", "Neconfirmată de website"],
          ]} />
        </section>
        <section className="pim-card seo-share">
          <h2 className="seo-heading"><Share2 size={19} /> Distribuire pe rețele sociale</h2>
          <article>
            {image ? <div className="seo-share-photo"><MediaImage key={image} src={image} site={site} alt={product.name} /></div> :
              <div className="seo-share-empty"><ExternalLink size={18} /> Imagine indisponibilă</div>}
            <div className="seo-share-text"><small>{urlDisplay.hostname}</small><strong>{socialTitle || "Titlu în lucru"}</strong>
              <p>{socialDescription || "Descriere indisponibilă"}</p></div>
          </article>
          <p className="seo-help">{nextContent}.</p>
        </section>
        <PublicationHistory data={publication} productId={product.id} />
      </div>
    </div>
  </div>;
}

function Advice({ positive, text }: { positive: boolean; text: string }) {
  const Icon = positive ? CircleCheck : CircleAlert;
  return <li data-positive={positive}><Icon size={16} aria-hidden="true" />{text}</li>;
}
