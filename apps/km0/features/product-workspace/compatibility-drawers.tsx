"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Archive, ArrowRight, History, Pencil } from "lucide-react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { ValueList } from "../../components/management";
import { VariantDialog } from "./variant-dialog";
import { modes } from "./compatibility-model";
export { modes } from "./compatibility-model";
import {
  loadFitmentHistory, saveFitmentRule, saveFitmentSettings,
  type FitmentChange, type FitmentPage, type FitmentRule, type FitmentSettings,
} from "./compatibility-actions";
import type { Product } from "./types";

export const verdicts: Record<FitmentChange["verdict"], string> = {
  compatible: "Compatibilă", unknown: "Necesită verificare", incompatible: "Incompatibilă",
};

export function FitmentStatus({ rule }: { rule: { verdict: FitmentRule["verdict"]; conditions?: string | null } }) {
  const conditional = rule.verdict === "compatible" && Boolean(rule.conditions);
  const tone = conditional ? "unknown" : rule.verdict;
  const mark = tone === "compatible" ? "✓" : tone === "incompatible" ? "×" : "•";
  return <span className="fitment-status" data-tone={tone}><span aria-hidden="true">{mark}</span>{conditional ? "Condiționată" : verdicts[rule.verdict]}</span>;
}

type DrawerCallbacks = { close: () => void; done: (text: string) => void; mark: (dirty: boolean) => void };

export function FitmentSettingsDrawer({ product, data, close, done, mark }: DrawerCallbacks & { product: Product; data: FitmentPage }) {
  const [mode, setMode] = useState<FitmentSettings["mode"] | "">(data.mode ?? "");
  const [error, setError] = useState("");
  const [conditions, setConditions] = useState(data.conditions ?? "");
  const [source, setSource] = useState(data.source ?? "");
  const [busy, setBusy] = useState(false);
  function differs(nextMode: typeof mode, nextConditions: string, nextSource: string) {
    return nextMode !== (data.mode ?? "") || (nextMode === "universal" &&
      (nextConditions.trim() !== (data.conditions ?? "") || nextSource.trim() !== (data.source ?? "")));
  }
  const dirty = differs(mode, conditions, source);
  function update(nextMode: typeof mode, nextConditions: string, nextSource: string) {
    setMode(nextMode);
    setConditions(nextConditions);
    setSource(nextSource);
    setError("");
    mark(differs(nextMode, nextConditions, nextSource));
  }
  function dismiss() {
    if (busy || (dirty && !confirm("Închizi configurarea fără să salvezi?"))) return;
    mark(false);
    close();
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || !dirty || busy) return;
    setBusy(true);
    setError("");
    const result = await saveFitmentSettings(product.id, {
      expectedVersion: data.version, mode,
      ...(mode === "universal" && {
        conditions: conditions.trim() || null,
        source: source.trim() || null,
      }),
    });
    if (result.ok) done("Tipul de compatibilitate a fost salvat.");
    else setError(result.message);
    setBusy(false);
  }
  return <VariantDialog title="Configurează compatibilitatea" close={dismiss}>
    <form className="fitment-form" onSubmit={save}>
      <fieldset disabled={busy}>
        <legend>Tip de compatibilitate</legend>
        {Object.entries(modes).map(([value, choice]) => <label className="fitment-choice" key={value}>
          <input type="radio" required name="mode" value={value} checked={mode === value}
            onChange={() => update(value as FitmentSettings["mode"], conditions, source)} />
          <span><strong>{choice.title}</strong><small>{choice.description}</small></span>
        </label>)}
      </fieldset>
      {mode === "universal" && <fieldset disabled={busy}>
        <legend>Cerințe și documentație</legend>
        <label>Condiții tehnice și de montaj<textarea name="conditions" rows={3} maxLength={1000} value={conditions}
          onChange={event => update(mode, event.target.value, source)} /></label>
        <label>Documentație sau referință<input name="source" maxLength={400} value={source}
          onChange={event => update(mode, conditions, event.target.value)} /></label>
      </fieldset>}
      {error && <p className="pim-save-feedback" data-kind="error" role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={dismiss}>Anulează</button><button className="pim-primary" disabled={!mode || !dirty || busy}>{busy ? "Se salvează…" : "Salvează tipul"}</button></footer>
    </form>
  </VariantDialog>;
}

export function FitmentRuleDrawer({ product, mode, rule, intent, canEdit, close, done, mark, showProduct }: DrawerCallbacks & {
  product: Product; mode: FitmentPage["mode"]; rule?: FitmentRule; intent: "add" | "view"; canEdit: boolean; showProduct?: boolean;
}) {
  const [editing, setEditing] = useState(intent === "add");
  const [pending, setPending] = useState<{ body: FitmentChange; target: string; scope: string; overridesProductRule: boolean }>();
  const [history, setHistory] = useState<Awaited<ReturnType<typeof loadFitmentHistory>>>();
  const [checkingHistory, setCheckingHistory] = useState(false);
  const [draft, setDraft] = useState<FitmentChange>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const managedHref=rule?.associationId?"/operatiuni/vehicule/"+rule.modelId+"?tab=compatibilitate&association="+rule.associationId:undefined;
  const reviewLabels={pending:"De verificat",verified:"Verificată",rejected:"Respinsă"};
  const description = rule ? [rule.manufacturer, rule.model, rule.vehicleVariant, rule.code, rule.year].join(" · ") : "";
  function dismiss() {
    if (busy || (dirty && !confirm("Închizi regula fără să salvezi?"))) return;
    mark(false);
    close();
  }
  async function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const vehicle = event.currentTarget.elements.namedItem("vehicleVariantId") as HTMLSelectElement | null;
    const variant = event.currentTarget.elements.namedItem("productVariantId") as HTMLSelectElement | null;
    const body: FitmentChange = {
      vehicleVariantId: rule?.vehicleVariantId ?? String(fields.get("vehicleVariantId") ?? ""),
      productVariantId: rule ? rule.productVariantId : String(fields.get("productVariantId") ?? "") || null,
      verdict: String(fields.get("verdict")) as FitmentChange["verdict"],
      evidence: String(fields.get("evidence")).trim(),
      conditions: String(fields.get("conditions") ?? "").trim() || null,
      expectedRuleId: rule?.id ?? null,
    };
    if (!body.vehicleVariantId || !body.evidence) {
      setError("Alege un vehicul și completează sursa evaluării.");
      return;
    }
    const target = rule ? description : vehicle?.selectedOptions[0]?.text ?? "";
    const scope = rule?.sku ?? variant?.selectedOptions[0]?.text ?? "Toate variantele";
    setError("");
    let overridesProductRule = false;
    if (!rule) {
      setBusy(true);
      const query = { vehicleVariantId: body.vehicleVariantId, limit: 1 };
      try {
        const [exact, common] = await Promise.all([
          loadFitmentHistory(product.id, { ...query, ...(body.productVariantId ? { productVariantId: body.productVariantId } : {}) }),
          body.productVariantId ? loadFitmentHistory(product.id, query) : undefined,
        ]);
        if (!exact.ok) {
          setError(exact.message);
          return;
        }
        if (common && !common.ok) {
          setError(common.message);
          return;
        }
        const latest = exact.data.items[0];
        if (latest && !latest.archived) {
          setError("Există deja o regulă activă pentru acest vehicul și această aplicabilitate. Deschide regula din tabel ca să o editezi.");
          return;
        }
        const productRule = common?.data.items[0];
        overridesProductRule = Boolean(productRule && !productRule.archived);
      } catch {
        setError("Regulile existente nu au putut fi verificate. Încearcă din nou.");
        return;
      } finally {
        setBusy(false);
      }
    }
    setDraft(body);
    setPending({ body, target, scope, overridesProductRule });
  }
  async function persist(body: FitmentChange, message: string) {
    setBusy(true);
    setError("");
    const result = await saveFitmentRule(product.id, body);
    if (result.ok) done(message);
    else setError(result.message);
    setBusy(false);
  }
  async function readHistory() {
    if (!rule) return;
    setCheckingHistory(true);
    setHistory(await loadFitmentHistory(product.id, { vehicleVariantId: rule.vehicleVariantId,
      ...(rule.productVariantId ? { productVariantId: rule.productVariantId } : {}), limit: 10 }));
    setCheckingHistory(false);
  }
  return <VariantDialog title={rule ? "Regulă de compatibilitate" : "Adaugă compatibilitate"} close={dismiss}>
    <div className="fitment-form">
      {pending && <section className="fitment-review">
        <h3>Confirmă regula</h3>
        <ValueList fields={[...(showProduct ? [["Produs", product.name] as const] : []), ["Vehicul", pending.target], ["Aplicabilitate", pending.scope],
          ["Rezultat", <FitmentStatus key="result" rule={pending.body} />],
          ["Condiții tehnice", pending.body.conditions], ["Dovadă", pending.body.evidence]]} />
        <p>{pending.overridesProductRule
          ? "Pentru acest SKU, regula are prioritate față de regula comună a produsului."
          : "Regula intră în vigoare pentru selecția afișată și este păstrată în istoricul de audit."}</p>
        <footer><button type="button" disabled={busy} onClick={() => { setPending(undefined); setError(""); }}>Înapoi</button>
          <button className="pim-primary" type="button" disabled={busy}
            onClick={() => persist(pending.body, "Regula de compatibilitate a fost salvată.")}>{busy ? "Se salvează…" : "Confirmă regula"}</button></footer>
      </section>}
      {editing && <form className="fitment-form" hidden={Boolean(pending)} onSubmit={review} onChange={() => { setDirty(true); mark(true); }}>
        <fieldset disabled={busy}>
          {rule ? <p><strong>{description}</strong><br />{rule.sku ?? "Toate variantele"}</p> : <>
            <CataloguePicker kind="vehicle" name="vehicleVariantId" label="Variantă vehicul" />
            <label>Aplicabilitate produs<select name="productVariantId" defaultValue={draft?.productVariantId ?? ""}>
              <option value="">Toate variantele</option>
              {product.variants.map(variant => <option value={variant.id} key={variant.id}>{variant.sku} · {variant.label}</option>)}
            </select></label>
            <p className="fitment-help">O regulă pe SKU are prioritate pentru același vehicul și același an.</p>
          </>}
          <label>Rezultat<select name="verdict" defaultValue={draft?.verdict ?? rule?.verdict ?? "unknown"}>
            <option value="unknown">{verdicts.unknown}</option>
            {mode === "vehicle_specific" && <option value="compatible">{verdicts.compatible}</option>}
            <option value="incompatible">{verdicts.incompatible}</option>
          </select></label>
          <label>Sursă și dovadă<textarea required name="evidence" rows={3} maxLength={400} defaultValue={draft?.evidence ?? rule?.evidence ?? ""}
            placeholder="Codul documentului producătorului, referința sau motivul verificării" /></label>
          <label>Condiții tehnice<textarea name="conditions" rows={3} maxLength={1000} defaultValue={draft?.conditions ?? rule?.conditions ?? ""} /></label>
        </fieldset>
        <footer><button type="button" onClick={dismiss} disabled={busy}>Anulează</button>
          <button className="pim-primary" disabled={busy}>{busy ? "Se verifică…" : "Revizuiește regula"} <ArrowRight size={15} /></button></footer>
      </form>}
      {rule && !editing && <>
        <div className="fitment-rule-title"><h3>{rule.manufacturer} {rule.model}</h3><FitmentStatus rule={rule} /></div>
        <ValueList fields={[["An de fabricație", rule.year], ["Variantă vehicul", rule.vehicleVariant], ["Cod model", rule.code],
          ["Aplicabilitate produs", rule.sku ?? "Toate variantele"], ["Starea regulii", rule.archived ? "Arhivată" : reviewLabels[rule.verification]], ["Sursă și dovadă", rule.evidence],
          ["Condiții tehnice", rule.conditions], ["Ultima evaluare", new Date(rule.reviewedAt).toLocaleString("ro-RO")],
          ["Operator", rule.reviewer]]} />
        <div className="fitment-tools">
          {managedHref&&<Link className="pim-button" href={managedHref}>Deschide asocierea din fișa modelului</Link>}
          {canEdit && !managedHref && <button type="button" onClick={() => setEditing(true)}><Pencil size={15} /> Editează regula</button>}
          <button type="button" disabled={checkingHistory} onClick={readHistory}><History size={15} /> {checkingHistory ? "Se încarcă…" : "Istoric evaluări"}</button>
          {canEdit && !managedHref && <button type="button" disabled={busy} onClick={() => {
            if (confirm("Arhivezi această regulă? Rezultatul poate fi preluat de o regulă comună sau poate deveni necunoscut în catalog, recomandări și service.")) {
              void persist({ vehicleVariantId: rule.vehicleVariantId, productVariantId: rule.productVariantId,
                expectedRuleId: rule.id, verdict: rule.verdict, evidence: rule.evidence, archived: true }, "Regula a fost arhivată.");
            }
          }}><Archive size={15} /> Arhivează</button>}
        </div>
        {history?.ok && <section className="fitment-history"><h3>Ultimele evaluări</h3>{history.data.items.map(revision => <article key={revision.id}>
          <strong>{revision.archived ? "Arhivată" : verdicts[revision.verdict]}</strong>
          <small>{new Date(revision.reviewedAt).toLocaleString("ro-RO")} · {revision.reviewer}</small>
          <p>{revision.evidence}</p>
        </article>)}</section>}
        {history && !history.ok && <p className="pim-save-feedback" data-kind="error" role="alert">{history.message}</p>}
      </>}
      {error && <p className="pim-save-feedback" data-kind="error" role="alert">{error}</p>}
    </div>
  </VariantDialog>;
}
