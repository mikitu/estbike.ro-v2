"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Archive, CircleHelp, Link2, Plus, Settings2 } from "lucide-react";
import { ValueList } from "../../components/management";
import { loadFitment, type FitmentPage, type FitmentQuery, type FitmentRule } from "./compatibility-actions";
import { FitmentRuleDrawer, FitmentSettingsDrawer } from "./compatibility-drawers";
import { modes } from "./compatibility-model";
import { FitmentRegister } from "./compatibility-register";
import { productWorkspaceHref } from "./navigation";
import type { Product } from "./types";
import "./compatibility.css";

type Drawer = { kind: "setup" | "add" | "request" } | { kind: "view"; rule: FitmentRule };
type Props = {
  product: Product;
  canReview: boolean;
  canConfigure: boolean;
  mark: (value: boolean) => void;
  onSettingsSaved?: (message: string) => void;
  catalogue?: {
    initialData?: FitmentPage;
    verificationOnly: boolean;
    startRule: boolean;
    closeStart: (message?: string) => void;
    onChanged: () => void;
  };
};

export function CompatibilityWorkspace({ canReview, ...props }: Props) {
  return canReview ? <CompatibilityManager {...props} /> :
    <section className="pim-card fitment-notice"><h2>Compatibilitate cu vehicule</h2>
      <p>Contul tău nu are acces la clasificare, reguli sau dovezi de compatibilitate.</p></section>;
}

function CompatibilityManager({ product, canConfigure, mark, onSettingsSaved, catalogue }: Omit<Props, "canReview">) {
  const [data, setData] = useState<FitmentPage | undefined>(catalogue?.initialData);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [revision, reload] = useState(0);
  const [loading, setLoading] = useState(!catalogue?.initialData);
  const [drawer, setDrawer] = useState<Drawer | undefined>(catalogue?.startRule ? { kind: "request" } : undefined);
  const verification = Boolean(catalogue?.verificationOnly);
  const [query, setQuery] = useState<FitmentQuery>({ offset: 0, limit: 10, needsReview: verification ? "true" : undefined });
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await loadFitment(product.id, query);
        if (!active) return;
        if (result.ok) {
          if (!result.data.items.length && result.data.offset) {
            setQuery(current => ({ ...current, offset: 0 }));
            return;
          }
          setData(result.data);
        } else setError(result.message);
      } catch {
        if (active) setError("Regulile nu au putut fi încărcate.");
      }
      if (active) setLoading(false);
    }, query.q ? 220 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [product.id, query, revision]);

  function refresh() {
    setLoading(true);
    setError("");
    reload(value => value + 1);
  }
  function filter(change: FitmentQuery) {
    setFeedback("");
    setError("");
    setLoading(true);
    setQuery(current => ({ ...current, offset: 0, ...change, ...(verification && { needsReview: "true", verdict: undefined, archived: undefined }) }));
  }
  function open(value: Drawer) {
    setFeedback("");
    setDrawer(value);
  }
  function close(message?: string) {
    mark(false);
    setDrawer(undefined);
    if (drawer?.kind === "request") catalogue?.closeStart(message);
  }
  function saved(message: string) {
    const requested = drawer?.kind === "request";
    close(message);
    setFeedback(message);
    refresh();
    if (!requested) catalogue?.onChanged();
  }

  const mode = data?.mode ?? null;
  const canEdit = !error && (mode === "vehicle_specific" || mode === "universal");
  const archivedOnly = mode === "not_applicable";
  const viewArchived = archivedOnly && !catalogue && query.archived === "true";
  const showRegister = data && (!archivedOnly || viewArchived);
  const requested = drawer?.kind === "request" && data && !loading && !error;
  const resolved = requested ? (canEdit ? "add" : !mode && canConfigure ? "setup" : undefined) : drawer?.kind;
  return <div className="fitment-workspace">
    {feedback && !error && <p className="pim-save-feedback" data-kind="success" role="status">{feedback}</p>}
    {error && <p className="pim-save-feedback" data-kind="error" role="alert">{error} <button type="button" onClick={refresh}>Reîncarcă</button></p>}
    <section className="pim-card fitment-surface">
      <header className="fitment-toolbar">
        <div className="fitment-heading"><span className="fitment-icon"><Link2 size={24} aria-hidden="true" /></span><div>
          <h2>{verification ? "Reguli care necesită verificare" : "Compatibilitate cu vehicule"}</h2>
          <p>{verification ? "Rezultate necunoscute pentru produsul selectat." : "Gestionează potrivirile și excluderile pe produs sau pe SKU."}</p>
        </div></div>
        <div className="fitment-tools">
          {data && canConfigure && !verification && <button type="button" className={mode ? "fitment-configure" : "fitment-accent"}
            disabled={loading || Boolean(error)} onClick={() => open({ kind: "setup" })}>
            <Settings2 size={16} aria-hidden="true" /> Configurează compatibilitatea
          </button>}
          {canEdit && !catalogue && <button type="button" className="fitment-accent" disabled={loading || query.archived === "true"} onClick={() => open({ kind: "add" })}>
            <Plus size={17} aria-hidden="true" /> {mode === "universal" ? "Adaugă excludere sau verificare" : "Adaugă compatibilitate"}
          </button>}
        </div>
      </header>
      {!data && loading && <p className="fitment-loading" role="status">Se încarcă informațiile despre compatibilitate…</p>}
      {data && <>
        {!catalogue && <div className="fitment-classification">
          <div><strong>Tip de compatibilitate</strong>
            <span className="fitment-mode" data-mode={mode ?? "unconfigured"}>{mode ? modes[mode].title : "Neconfigurată"}</span>
          </div>
          <small>{mode ? "Clasificare la nivel de produs" : "Categorie · " + product.categoryName}</small>
        </div>}
        {requested && !resolved && <aside className="fitment-notice">
          <CircleHelp size={19} aria-hidden="true" /><div>
            <strong>{archivedOnly ? "Acest produs nu necesită potrivirea cu un vehicul." : "Clasificarea trebuie stabilită de un operator autorizat."}</strong>
            <div className="fitment-tools"><button type="button" onClick={() => close()}>Închide fluxul de creare</button></div>
          </div>
        </aside>}
        {!mode && <aside className="fitment-notice" aria-label="Clasificare necesară">
          <CircleHelp size={19} aria-hidden="true" /><div>
            <strong>Alege tipul de compatibilitate</strong>
            <p>Alege „Nu se aplică” pentru echipament a cărui potrivire depinde de purtător. Alege „Specifică vehiculului” pentru potriviri care depind de modelul și anul de fabricație.</p>
          </div>
        </aside>}
        {archivedOnly && <section className="fitment-notice fitment-mode-panel">
          <CircleHelp size={19} aria-hidden="true" /><div>
            <h3>Compatibilitatea cu vehiculele nu se aplică acestui produs</h3>
            <p>Pentru dimensiuni, caracteristici și utilizare consultă specificațiile sau variantele produsului.</p>
            <div className="fitment-tools">
              <Link className="pim-button" href={productWorkspaceHref(product.id, "sku")}>Variante SKU</Link>
              <Link className="pim-button" href={productWorkspaceHref(product.id, "specificatii")}>Specificații și atribute</Link>
              {data.hasArchived && !catalogue && <button type="button" aria-pressed={viewArchived}
                onClick={() => filter({ archived: viewArchived ? undefined : "true" })}>
                <Archive size={15} aria-hidden="true" /> {viewArchived ? "Ascunde regulile arhivate" : "Vezi regulile arhivate"}
              </button>}
            </div>
          </div>
        </section>}
        {mode === "universal" && <section className="fitment-notice fitment-mode-panel">
          <CircleHelp size={19} aria-hidden="true" /><div>
            <h3>Condiții pentru compatibilitatea universală</h3>
            <p>Verifică cerințele înainte de montaj. Tabelul listează excluderile și verificările pe vehicul.</p>
            <ValueList fields={[["Condiții tehnice și de montaj", data.conditions ?? "Nicio condiție înregistrată"],
              ["Documentație sau referință", data.source ?? "Nicio referință înregistrată"]]} />
          </div>
        </section>}
        {showRegister && <FitmentRegister data={data} query={query} loading={loading} filter={filter}
          inspect={rule => open({ kind: "view", rule })} archivedOnly={archivedOnly} verification={verification} compact={Boolean(catalogue)} />}
        {resolved === "setup" && <FitmentSettingsDrawer data={data} product={product} close={close} mark={mark} done={message => {
          if (drawer?.kind === "request") {
            mark(false);
            setFeedback(message);
            refresh();
            catalogue?.onChanged();
          } else if (onSettingsSaved) {
            close();
            setLoading(true);
            onSettingsSaved(message);
          } else saved(message);
        }} />}
        {(resolved === "add" || resolved === "view") &&
          <FitmentRuleDrawer product={product} mode={mode} intent={resolved} rule={drawer?.kind === "view" ? drawer.rule : undefined}
            canEdit={canEdit && (drawer?.kind !== "view" || !drawer.rule.archived)} showProduct={Boolean(catalogue)} done={saved} close={close} mark={mark} />}
      </>}
    </section>
  </div>;
}
