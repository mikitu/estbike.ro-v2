"use client";

import { useActionState } from "react";
import { CircleHelp, Coins, ShoppingBasket, Tag } from "lucide-react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { DataTable, Feedback, SummaryCard } from "../../components/management";
import { runSimulation, type SimulationState } from "./actions";
import { BasketFields } from "./editor-fields";
import { outcomeNames, promotionMoney } from "./model";

export function PromotionSimulator({ customers }: { customers: boolean }) {
  const [state, simulate, pending] = useActionState<SimulationState, FormData>(runSimulation, {});
  const result = state.result;
  return <div className="promo-workspace">
    <section className="table-card promo-panel"><h2>Simulare pe un coș de test</h2>
      <p className="taxonomy-soft">Simularea verifică regulile și prețurile din API. Nu rezervă utilizări și nu modifică prețurile din catalog.</p>
    </section>
    <div className="promo-master promo-simulation">
      <form className="table-card operation-form" action={simulate}>
        <h2>Coș pentru simulare</h2>
        <fieldset disabled={pending}>
          <div className="promo-fields">
            <label>Cod de reducere<input name="code" minLength={4} maxLength={64} autoComplete="off" required /></label>
            <label>Monedă<select name="currency" defaultValue="RON"><option>RON</option><option>EUR</option></select></label>
          </div>
          <BasketFields />
          {customers && <CataloguePicker kind="customer" name="customerId" label="Client de test (opțional)" required={false} />}
          <button className="action-button" type="submit">{pending ? "Se calculează…" : "Rulează simularea"}</button>
        </fieldset>
        {state.message && <p className="notice" role="alert">{state.message}</p>}
      </form>
      <div aria-busy={pending} className="promo-workspace">
        {!result ? <Feedback title="Nicio simulare efectuată">Adaugă variantele și codul pe care vrei să-l verifici.</Feedback> : <>
          <section className="table-card promo-panel" aria-live="polite"><h2>{outcomeNames[result.outcome]}</h2>
            {result.promotion?.description && <p>{result.promotion.description}</p>}
          </section>
          <div className="promo-metrics">
            <SummaryCard label="Subtotal produse" icon={<ShoppingBasket size={19} />} value={promotionMoney(result.subtotalMinor, result.currency)} />
            <SummaryCard label="Reducere" icon={<Tag size={19} />} value={promotionMoney(result.discountMinor, result.currency)} />
            <SummaryCard label="Total produse" icon={<Coins size={19} />} value={promotionMoney(result.merchandiseTotalMinor, result.currency)} />
          </div>
          <DataTable label="Alocarea reducerii pe variante" columns={["Variantă", "Cant.", "Preț unitar", "Eligibilitate", "Reducere", "Total"]}
            rows={result.lines.map(line => ({ key: line.variantId, cells: [
              state.labels?.[line.variantId] ?? "Variantă din coș", line.quantity, promotionMoney(line.unitMinor, result.currency),
              line.eligible ? "Eligibilă" : "Neeligibilă", promotionMoney(line.discountMinor, result.currency), promotionMoney(line.totalMinor, result.currency),
            ] }))} />
          <p className="taxonomy-soft promo-inline"><CircleHelp size={16} aria-hidden="true" /> API-ul nu detaliază motivele sau marja pe fiecare linie. Totalul acoperă produsele din coș.</p>
        </>}
      </div>
    </div>
  </div>;
}
