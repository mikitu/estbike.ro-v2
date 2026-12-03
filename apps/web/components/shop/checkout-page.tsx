"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type HTMLInputTypeAttribute, type ReactNode } from "react";
import { stores } from "../../lib/home";
import {
  basketAvailabilityError, basketTotals, createDemoOrder, deliveryOptions, describeVariant, paymentOptions,
  type DeliveryId, type PaymentId,
} from "../../lib/shop/store";
import { formatMoney } from "../../lib/shop/types";
import { OrderSummary, ShopEmptyState, ShopFlowHeader } from "./basket-common";
import { useShop } from "./shop-provider";

const contactFields = [
  { name: "firstName", label: "Prenume", required: true },
  { name: "lastName", label: "Nume", required: true },
  { name: "email", label: "Adresă de email", type: "email", required: true },
  { name: "phone", label: "Telefon", type: "tel", required: true },
] as const;
const addressFields = [
  { name: "county", label: "Județ", required: true },
  { name: "city", label: "Localitate", required: true },
  { name: "street", label: "Stradă", required: true },
  { name: "number", label: "Număr", required: true },
  { name: "additional", label: "Bloc / Scară / Apartament", required: false },
  { name: "postal", label: "Cod poștal", numeric: true, required: true },
] as const;

type CheckoutField = {
  name: string;
  label: string;
  required: boolean;
  type?: HTMLInputTypeAttribute;
  numeric?: boolean;
};

function FormField({ name, label, required, type, numeric, error }: CheckoutField & { error?: string }) {
  const id = "checkout-" + name;
  return (
    <div className="shop-checkout-field">
      <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
      <input
        id={id} name={name} type={type ?? "text"} required={required}
        inputMode={numeric ? "numeric" : undefined} maxLength={name === "postal" ? 6 : 150}
        aria-invalid={error ? true : undefined} aria-describedby={error ? id + "-error" : undefined}
      />
      {error && <p id={id + "-error"} className="shop-stock-error">{error}</p>}
    </div>
  );
}

function CheckoutPanel({ legend, children, hidden }: { legend: string; children: ReactNode; hidden?: boolean }) {
  return <fieldset className="shop-checkout-panel" hidden={hidden} disabled={hidden}><legend>{legend}</legend>{children}</fieldset>;
}

function validateCheckout(data: FormData, delivery: DeliveryId, payment: PaymentId | "") {
  const values = (name: string) => String(data.get(name) ?? "").trim();
  const errors: Record<string, string> = {};
  const fields: readonly CheckoutField[] = delivery === "pickup" ? contactFields : [...contactFields, ...addressFields];

  for (const field of fields) {
    if (field.required && !values(field.name)) errors[field.name] = "Completează acest câmp.";
  }
  if (values("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values("email"))) {
    errors.email = "Introdu o adresă de email validă.";
  }
  const phoneDigits = values("phone").replace(/\D/g, "");
  if (values("phone") && (!/^\+?[\d(). -]+$/.test(values("phone")) || phoneDigits.length < 9 || phoneDigits.length > 15)) {
    errors.phone = "Introdu un număr de telefon valid.";
  }
  if (delivery !== "pickup" && values("postal") && !/^\d{6}$/.test(values("postal"))) {
    errors.postal = "Codul poștal trebuie să aibă șase cifre.";
  }
  if (delivery === "pickup" && !stores.some(({ slug }) => slug === values("store"))) {
    errors.store = "Alege magazinul de ridicare.";
  }
  if (!deliveryOptions.some(({ id }) => id === delivery)) errors.delivery = "Alege metoda de livrare.";
  if (!paymentOptions.some(({ id }) => id === payment)) errors.payment = "Alege metoda de plată.";
  return errors;
}

export function CheckoutPage() {
  const router = useRouter();
  const { basket, ready } = useShop();
  const [delivery, setDelivery] = useState<DeliveryId>("standard");
  const [payment, setPayment] = useState<PaymentId | "">("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submissionError, setSubmissionError] = useState("");
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const submitting = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  const cost = deliveryOptions.find(({ id }) => id === delivery)?.cost ?? 0;
  const availabilityError = basket.length > 0 ? basketAvailabilityError(basket) : undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const data = new FormData(event.currentTarget);
    const nextErrors = validateCheckout(data, delivery, payment);
    setErrors(nextErrors);
    setSubmissionError(availabilityError ?? "");
    if (Object.keys(nextErrors).length > 0 || !payment || availabilityError) {
      requestAnimationFrame(() => feedback.current?.focus());
      return;
    }

    submitting.current = true;
    setAwaitingConfirmation(true);
    const result = createDemoOrder({ delivery, payment, pickupStore: String(data.get("store") ?? "") });
    if (result.error) {
      submitting.current = false;
      setAwaitingConfirmation(false);
      setSubmissionError(result.error);
      requestAnimationFrame(() => feedback.current?.focus());
      return;
    }
    if (result.order) router.push("/comanda-confirmata/" + result.order.id);
  }

  return (
    <main id="continut" className="shell shop-flow shop-checkout">
      <ShopFlowHeader title="Finalizează comanda" />
      {awaitingConfirmation ? <p role="status" className="shop-flow-loading">Se pregătește confirmarea…</p> :
        !ready ? <p role="status" className="shop-flow-loading">Se încarcă comanda…</p> :
        basket.length === 0 ? <ShopEmptyState title="Coșul tău este gol">Adaugă produse pentru a încerca o comandă demonstrativă.</ShopEmptyState> :
        <>
          <p className="shop-checkout-intro"><ShieldCheck size={19} aria-hidden="true" /> Checkout demonstrativ. Folosește date fictive. Datele de contact și adresa sunt folosite doar pentru validarea formularului.</p>
          <form className="shop-flow-columns shop-checkout-layout" onSubmit={submit} noValidate autoComplete="off">
            <div className="shop-checkout-fields">
              {(Object.keys(errors).length > 0 || submissionError) && <div className="shop-form-errors" role="alert" tabIndex={-1} ref={feedback}>
                {submissionError || "Verifică informațiile marcate în formular."}
              </div>}
              <CheckoutPanel legend="Date de contact">
                <div className="shop-checkout-field-grid">
                  {contactFields.map((field) => <FormField key={field.name} {...field} error={errors[field.name]} />)}
                </div>
              </CheckoutPanel>

              <CheckoutPanel legend="Metoda de livrare">
                <div className="shop-methods">
                  {deliveryOptions.map((option) => <label key={option.id} className="shop-method-option">
                    <input name="delivery" type="radio" value={option.id} checked={delivery === option.id} onChange={() => setDelivery(option.id)} required />
                    <span>{option.name}</span><strong>{option.cost === 0 ? "Gratuit" : formatMoney(option.cost)}</strong>
                  </label>)}
                </div>
                {errors.delivery && <p className="shop-stock-error">{errors.delivery}</p>}
                <div className="shop-checkout-field shop-shop-picker" hidden={delivery !== "pickup"}>
                  <label htmlFor="checkout-store">Magazin pentru ridicare <span aria-hidden="true">*</span></label>
                  <select id="checkout-store" name="store" required disabled={delivery !== "pickup"} aria-invalid={errors.store ? true : undefined} aria-describedby={errors.store ? "checkout-store-error" : undefined} defaultValue="">
                    <option value="">Selectează magazinul</option>
                    {stores.map(({ slug, name, address }) => <option key={slug} value={slug}>{name} · {address}</option>)}
                  </select>
                  {errors.store && <p className="shop-stock-error" id="checkout-store-error">{errors.store}</p>}
                </div>
              </CheckoutPanel>

              <CheckoutPanel legend="Adresa de livrare" hidden={delivery === "pickup"}>
                <div className="shop-checkout-field-grid">
                  {addressFields.map((field) => <FormField key={field.name} {...field} error={errors[field.name]} />)}
                  <div className="shop-checkout-field shop-checkout-notes">
                    <label htmlFor="checkout-notes">Observații pentru livrare</label>
                    <textarea name="notes" id="checkout-notes" rows={3} maxLength={500} />
                  </div>
                </div>
              </CheckoutPanel>

              <CheckoutPanel legend="Metoda de plată">
                <div className="shop-methods">
                  {paymentOptions.map((option) => <label key={option.id} className="shop-method-option">
                    <input name="payment" type="radio" value={option.id} checked={payment === option.id} onChange={() => setPayment(option.id)} required aria-describedby={errors.payment ? "checkout-payment-error" : undefined} />
                    <span>{option.name}</span>
                  </label>)}
                </div>
                {errors.payment && <p className="shop-stock-error" id="checkout-payment-error">{errors.payment}</p>}
                {payment === "card" && <p className="shop-simulated-card" role="status"><ShieldCheck size={18} aria-hidden="true" /> Plată cu cardul simulată. Formularul nu cere datele cardului.</p>}
              </CheckoutPanel>
              <Link href="/cos" className="shop-action shop-action-outline"><ArrowLeft size={17} aria-hidden="true" /> Înapoi la coș</Link>
            </div>

            <OrderSummary totals={basketTotals(basket, cost)} items={
              <ul className="shop-checkout-summary-items">
                {basket.map(({ id, product, variant, quantity, unitPrice }) => <li key={id}>
                  <div><p>{quantity} × {product.name}</p>{variant && <small>{describeVariant(variant)}</small>}</div>
                  <strong>{formatMoney(quantity * unitPrice)}</strong>
                </li>)}
              </ul>
            }>
              {availabilityError && <p className="shop-stock-error" role="alert">{availabilityError}</p>}
              <button className="shop-action shop-action-primary" type="submit" disabled={Boolean(availabilityError)}>Plasează comanda <ArrowRight size={18} aria-hidden="true" /></button>
              <p className="shop-payment-note"><ShieldCheck size={16} aria-hidden="true" /> Comandă și plată simulate</p>
            </OrderSummary>
          </form>
        </>}
    </main>
  );
}
