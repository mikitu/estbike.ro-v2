import { CataloguePicker } from "../../components/catalogue-picker";
import { MutationForm } from "../../components/mutation-form";
import { Field, SelectField, TextField } from "../../components/operations";
import { saveCampaign, saveCode, savePartner, savePolicy, toggleCode, updateCampaignState } from "./actions";
import { DiscountFields, PolicyTarget, TargetsEditor } from "./editor-fields";
import { localDateInput, minorInput, partnerNames, type Campaign, type CampaignState, type Policy, type Target } from "./model";

const currencies = ["RON", "EUR"] as const;
const kinds = Object.keys(partnerNames) as (keyof typeof partnerNames)[];

export function CurrencyField({ value = "RON" }: { value?: Campaign["configuration"]["currency"] }) {
  return <SelectField name="currency" label="Monedă" options={currencies} value={value} />;
}

function Validity({ base }: { base?: { startsAt?: string | null; endsAt?: string | null } }) {
  return <>
    <DateField name="startsAt" label="Început, ora României" value={base?.startsAt} />
    <DateField name="endsAt" label="Sfârșit, ora României" value={base?.endsAt} />
  </>;
}

function DateField({ name, label, value }: { name: string; label: string; value?: string | null }) {
  const date = localDateInput(value);
  const hasSeconds = date.length > 16 && date.slice(16) !== ":00.000";
  return <label>{label}<input name={name} type="datetime-local" step={hasSeconds ? "0.001" : "60"}
    defaultValue={hasSeconds ? date : date.slice(0, 16)} /></label>;
}

function Amount({ name, label, value }: { name: string; label: string; value?: string }) {
  return <label>{label}<input name={name} type="text" inputMode="decimal" defaultValue={minorInput(value)} /></label>;
}

function Limit({ name, label, value }: { name: string; label: string; value?: number | null }) {
  return <label>{label}<input name={name} type="number" min={1} max={1_000_000_000} defaultValue={value ?? ""} /></label>;
}

function Check({ name, label, value }: { name: string; label: string; value?: boolean }) {
  return <label className="promo-check"><input name={name} type="checkbox" value="1" defaultChecked={value} />{label}</label>;
}

export function CampaignEditor({ campaign, kinds, names }: { campaign?: Campaign; kinds: Target["kind"][]; names: Record<string, string> }) {
  const configuration = campaign?.configuration;
  return <MutationForm title={campaign ? "Salvează campania" : "Creează ciorna"}
    action={saveCampaign.bind(null, campaign?.id, campaign?.version)}>
    <div className="promo-fields">
      <Field label="Denumire" name="name" max={120} value={campaign?.name} />
      <CurrencyField value={configuration?.currency} />
      <DiscountFields discount={configuration?.discount} />
      <Validity base={configuration} />
      <TextField label="Descriere publică" name="publicDescription" optional max={1000} value={configuration?.publicDescription} />
      <TextField label="Notă internă" name="internalDescription" optional value={configuration?.internalDescription} />
    </div>
    <div className="promo-form-section">
      <h3>Praguri și limite</h3>
      <div className="promo-fields">
        <Amount label="Prag coș" name="minimumBasket" value={configuration?.minimumBasketMinor} />
        <Amount label="Prag produse eligibile" name="minimumEligible" value={configuration?.minimumEligibleMinor} />
        <Amount label="Reducere maximă" name="maximumDiscount" value={configuration?.maximumDiscountMinor} />
        <Limit label="Cantitate eligibilă minimă" name="minimumQuantity" value={configuration?.minimumEligibleQuantity} />
        <Limit label="Utilizări totale" name="maxRedemptions" value={configuration?.maxRedemptions} />
        <Limit label="Utilizări per client" name="perCustomer" value={configuration?.perCustomer} />
        <Field label="Referință aprobare comercială" name="approvalReference" optional max={200} value={configuration?.commercialApprovalReference} />
        <Check label="Cumul cu reducerile publice, dacă politicile permit" name="allowPublicPromotion" value={configuration?.allowPublicPromotion} />
      </div>
    </div>
    <div className="promo-form-section">
      <h3>Eligibilitate</h3>
      <Check label="Necesită client verificat" name="verified" value={configuration?.customerMode === "verified"} />
      <TargetsEditor targets={configuration?.targets ?? []} kinds={kinds} names={names} />
    </div>
  </MutationForm>;
}

const lifecycle = {
  active: ["Activează campania", "Confirmi activarea campaniei din această versiune?"],
  scheduled: ["Programează campania", "Confirmi programarea conform perioadei aprobate?"],
  paused: ["Suspendă campania", "Confirmi suspendarea campaniei?"],
  archived: ["Arhivează campania", "Confirmi arhivarea definitivă a campaniei?"],
} satisfies Record<CampaignState["state"], readonly [string, string]>;

export function StateAction({ campaign, state }: { campaign: Campaign; state: CampaignState["state"] }) {
  const [title, confirmation] = lifecycle[state];
  return <MutationForm title={title} confirmation={confirmation} action={updateCampaignState.bind(null, campaign.id, campaign.version, state)} />;
}

export function CodeEditor({ campaignId, customer, partner }: { campaignId: string; customer: boolean; partner: boolean }) {
  return <MutationForm title="Creează codul" action={saveCode.bind(null, campaignId)} copyReferences>
    <p className="taxonomy-soft">Lasă codul liber pentru generare automată. Codurile personale și cele de unică folosință se generează automat.</p>
    <div className="promo-fields">
      <label>Cod de reducere<input className="promo-code" name="code" minLength={4} maxLength={64} pattern="[A-Za-z0-9_\-]+" autoComplete="off" /></label>
      <Validity />
      <Limit label="Utilizări totale" name="maxRedemptions" />
      <Limit label="Utilizări per client" name="perCustomer" />
    </div>
    {customer && <CataloguePicker kind="customer" name="customerId" label="Client (opțional)" required={false} />}
    {partner && <CataloguePicker kind="partner" name="partnerId" label="Partener (opțional)" required={false} />}
  </MutationForm>;
}

export function CodeToggle({ campaignId, codeId, active }: { campaignId: string; codeId: string; active: boolean }) {
  return <MutationForm title={active ? "Dezactivează codul" : "Activează codul"} action={toggleCode.bind(null, campaignId, codeId, !active)}
    confirmation={active ? "Confirmi dezactivarea acestui cod?" : "Confirmi reactivarea acestui cod?"} />;
}

export function PolicyEditor({ policy }: { policy?: Policy }) {
  return <MutationForm title={policy ? "Salvează politica" : "Adaugă politica"}
    action={savePolicy.bind(null, policy?.id, policy?.version)} confirmation="Confirmi aplicarea regulii comerciale și a limitelor pentru această entitate?">
    {!policy && <PolicyTarget />}
    <div className="promo-fields">
      <Field name="approvalReference" label="Referință aprobare comercială" max={200} value={policy?.approvalReference} />
      <Validity base={policy} />
      <Amount name="maximum" label="Reducere maximă (%)" value={policy?.maximumBasisPoints?.toString()} />
      <Amount name="minimumMargin" label="Marjă brută minimă (%)" value={policy?.minimumGrossMarginBasisPoints?.toString()} />
      <Check name="allowCode" label="Permite coduri de reducere" value={policy?.allowCode} />
      <Check name="allowPublicPromotion" label="Permite cumul cu reducerile publice" value={policy?.allowPublicPromotion} />
    </div>
    <p className="taxonomy-soft">Marja se verifică în API. Produsele fără cost sau TVA autoritativ sunt excluse când o politică cere protecția marjei.</p>
  </MutationForm>;
}

export function PartnerEditor() {
  return <MutationForm title="Adaugă partenerul" action={savePartner}>
    <div className="promo-fields">
      <Field name="name" label="Nume partener" max={120} />
      <SelectField name="kind" label="Tip partener" options={kinds} labels={partnerNames} />
    </div>
  </MutationForm>;
}
