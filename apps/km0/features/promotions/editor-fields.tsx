"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import type { OptionKind } from "../../lib/catalogue-options";
import { minorInput, targetNames, type CampaignInput, type PolicyInput, type Target } from "./model";

const pick = { brand: "brand", category: "category", product: "product", variant: "sku", customer: "customer" } satisfies Record<Target["kind"], OptionKind>;

export function DiscountFields({ discount }: { discount?: CampaignInput["configuration"]["discount"] }) {
  const [type, setType] = useState(discount?.type ?? "percentage");
  return <>
    <label>Tip reducere<select name="discountType" value={type} onChange={event => setType(event.target.value === "fixed" ? "fixed" : "percentage")}>
      <option value="percentage">Procentuală</option><option value="fixed">Sumă fixă</option>
    </select></label>
    {type === "percentage" ? <label key="pct">Reducere (%)<input name="percentage" type="text" inputMode="decimal" required
      defaultValue={discount?.type === "percentage" ? minorInput(String(discount.basisPoints)) : ""} /></label>
      : <label key="fixed">Sumă în moneda campaniei<input name="fixed" type="text" inputMode="decimal" required
        defaultValue={discount?.type === "fixed" ? minorInput(discount.amountMinor) : ""} /></label>}
  </>;
}

type RuleRow = { key: number; kind: Target["kind"]; initial?: Target; mode: Target["mode"] };
type Names = Record<string, string>;

export function TargetsEditor({ targets, names, kinds }: { targets: Target[]; names: Names; kinds: readonly Target["kind"][] }) {
  const [rows, setRows] = useState<RuleRow[]>(targets.map((target, key) => ({ key, kind: target.kind, mode: target.mode, initial: target })));
  const [next, setNext] = useState(targets.length);
  function add() {
    const kind = kinds[0];
    if (!kind) return;
    setRows(current => [...current, { key: next, kind, mode: "include" }]);
    setNext(next + 1);
  }
  return <div className="promo-rules">
    {rows.map(row => {
      const prefix = "target-" + row.key + "-";
      return <div className="promo-rule" key={row.key}>
        <input type="hidden" name="targetRow" value={row.key} />
        <div className="promo-rule-head">
          {row.initial ? <>
            <input type="hidden" name={prefix + "kind"} value={row.kind} />
            <input type="hidden" name={prefix + "id"} value={row.initial.id} />
            <span><strong>{targetNames[row.kind]}</strong> · {names[row.kind + ":" + row.initial.id] ?? "Entitate asociată"}</span>
          </> : <label>Tip de entitate<select name={prefix + "kind"} value={row.kind} onChange={event => {
            const kind = event.target.value as Target["kind"];
            setRows(current => current.map(item => item.key === row.key ? { ...item, kind } : item));
          }}>{kinds.map(kind => <option key={kind} value={kind}>{targetNames[kind]}</option>)}</select></label>}
          <label>Regulă<select name={prefix + "mode"} defaultValue={row.mode}>
            <option value="include">Include</option><option value="exclude">Exclude</option>
          </select></label>
          <IconAction label={"Elimină regula " + (rows.indexOf(row) + 1)} destructive
            onClick={() => setRows(current => current.filter(item => item.key !== row.key))}><Trash2 size={17} /></IconAction>
        </div>
        {!row.initial && <CataloguePicker key={row.kind} kind={pick[row.kind]} name={prefix + "id"} label={targetNames[row.kind]} />}
        {row.kind === "category" && <label className="promo-check">
          <input type="checkbox" name={prefix + "descendants"} value="1" defaultChecked={row.initial?.descendants} /> Include subcategoriile
        </label>}
      </div>;
    })}
    {kinds.length > 0 && <button type="button" className="km0-action" onClick={add} disabled={rows.length >= 200}>
      <Plus size={16} aria-hidden="true" /> Adaugă regulă
    </button>}
  </div>;
}

export function PolicyTarget() {
  const [scope, setScope] = useState<PolicyInput["scope"]>("brand");
  return <>
    <label>Domeniu<select name="scope" value={scope} onChange={event => setScope(event.target.value as PolicyInput["scope"])}>
      <option value="brand">Marcă</option><option value="product">Produs</option><option value="variant">Variantă</option>
    </select></label>
    <CataloguePicker key={scope} name="scopeTarget" kind={pick[scope]} label={targetNames[scope]} />
  </>;
}

export function BasketFields() {
  const [lines, setLines] = useState([0]);
  const [next, setNext] = useState(1);
  return <div className="promo-rules">
    {lines.map((line, index) => <div key={line} className="promo-rule">
      <input type="hidden" name="simulationRow" value={line} />
      <div className="promo-rule-head">
        <strong>Varianta {index + 1}</strong>
        <label>Cantitate<input name={"line-" + line + "-quantity"} type="number" min={1} max={999} defaultValue={1} required /></label>
        {lines.length > 1 && <IconAction label={"Elimină varianta " + (index + 1)} destructive
          onClick={() => setLines(current => current.filter(item => item !== line))}><Trash2 size={17} /></IconAction>}
      </div>
      <CataloguePicker kind="sku" name={"line-" + line + "-variant"} label={"Variantă SKU " + (index + 1)} labelName={"line-" + line + "-variantLabel"} />
    </div>)}
    <button type="button" className="km0-action" disabled={lines.length >= 100}
      onClick={() => { setLines(current => [...current, next]); setNext(next + 1); }}><Plus size={16} aria-hidden="true" /> Adaugă variantă</button>
  </div>;
}
