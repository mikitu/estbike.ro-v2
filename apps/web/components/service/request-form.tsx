"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { universes, type UniverseId } from "../../lib/adventure";
import { stores } from "../../lib/business";
import { serviceVehicles, type ServiceVehicleType } from "../../lib/service/config";
import { serviceRequestRepository, validServicePhone } from "../../lib/service/requests";
import { normalizeSearch, productHref, type Compatibility } from "../../lib/shop/types";
import type { VehicleSnapshot } from "../../lib/service/requests";
import { evaluateCompatibility } from "../../lib/shop/compatibility";
import { useGarageVehicles } from "./garage-store";
import { emptyVehicle, VehicleFields, vehicleSnapshot, type VehicleFieldsValue } from "./vehicle-fields";

export type MatchProduct = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  universes: readonly UniverseId[];
  specialist: boolean;
  compatibility: readonly Compatibility[];
};
export type FormKind = "cerere-produs" | "compatibilitate" | "feedback";
const buttons: Record<FormKind, string> = {
  "cerere-produs": "Trimite cererea", compatibilitate: "Solicită verificarea", feedback: "Trimite feedbackul",
};

function Field({ name, label, type = "text", required = false, initial }: {
  name: string; label: string; type?: string; required?: boolean; initial?: string;
}) {
  const id = useId();
  return <div className="svc-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} name={name} type={type} required={required} maxLength={type === "tel" ? 30 : 180} defaultValue={initial} />
  </div>;
}

function TextField({ name, label, required = false }: { name: string; label: string; required?: boolean }) {
  const id = useId();
  return <div className="svc-field svc-field-full"><label htmlFor={id}>{label}</label>
    <textarea id={id} name={name} rows={3} maxLength={1800} required={required} />
  </div>;
}
function LocationField() {
  return <div className="svc-field"><label htmlFor="svc-location">Locație de contact preferată (opțional)</label>
    <select id="svc-location" name="location"><option value="">De stabilit cu echipa</option>
      {stores.map(store => <option key={store.slug} value={store.slug}>{store.name}</option>)}</select>
  </div>;
}

export function ServiceRequestForm({ kind, initial = {}, products = [], today }: {
  kind: FormKind;
  initial?: { vehicle?: ServiceVehicleType; garage?: string; product?: string; definition?: VehicleSnapshot };
  products?: readonly MatchProduct[];
  today: string;
}) {
  const garageVehicles = useGarageVehicles();
  const [vehicle, setVehicle] = useState<VehicleFieldsValue | null>(null);
  const [garage, setGarage] = useState(initial.garage ?? "");
  const [selected, setSelected] = useState(initial.product ?? "");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const saved = garageVehicles.find(item => item.id === garage);
  const current = vehicle ?? saved ?? initial.definition ?? { ...emptyVehicle, type: initial.vehicle ?? "" };
  const universe = serviceVehicles.find(item => item.value === current.type)?.universe;
  const selectedProduct = products.find(item => item.slug === selected);
  const search = normalizeSearch(query.trim());
  const shortlist = products.filter(item => item.slug === selected || (
    (!universe || item.universes.includes(universe)) && normalizeSearch(item.name + " " + item.sku).includes(search)
  ));
  const match = evaluateCompatibility(vehicleSnapshot(current), selectedProduct?.compatibility ?? [], selectedProduct?.specialist ?? false);
  const verifiedMatch = match.verified;
  const compatibilityStatus = match.status === "review" ? "Necesită confirmarea unui specialist" : match.label;
  const requiresContact = kind !== "feedback";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "").trim();
    const snapshot = vehicleSnapshot(current);
    const phone = get("phone");
    const name = get("name");
    const email = get("email") || undefined;
    const location = stores.find(store => store.slug === get("location"))?.slug;
    const description = get("description");
    const notes = get("notes") || undefined;
    const fail = (message: string) => setError(message);

    if ((requiresContact || phone) && !validServicePhone(phone)) return fail("Introdu un număr de telefon valid, cu 7–15 cifre.");
    if (requiresContact && !name) return fail("Introdu numele pentru a continua.");
    if (requiresContact && !snapshot) return fail("Alege tipul de vehicul și introdu producătorul și modelul.");
    if (current.year && (!/^\d{4}$/.test(current.year) || Number(current.year) < 1880 || Number(current.year) > Number(today.slice(0, 4)) + 1)) {
      return fail("Introdu un an de fabricație valid.");
    }

    const contact = { name, phone, email };
    if (kind === "feedback") {
      if (!description) return fail("Scrie mesajul de feedback.");
      const rating = get("rating");
      if (!["1", "2", "3", "4", "5"].includes(rating)) return fail("Alege o evaluare.");
      serviceRequestRepository.simulate({ kind: "feedback", workshopLocationId: location, rating, description, phone: phone || undefined });
    } else if (snapshot && kind === "cerere-produs") {
      if (!description) return fail("Descrie produsul sau piesa pe care o cauți.");
      serviceRequestRepository.simulate({ kind: "product", vehicle: snapshot, productId: selectedProduct?.id, sku: get("code") || selectedProduct?.sku, description, notes, contact });
    } else if (snapshot && kind === "compatibilitate") {
      if (!selectedProduct) return fail("Alege produsul pentru care ceri verificarea.");
      serviceRequestRepository.simulate({ kind: "compatibility", vehicle: snapshot, vehicleId: saved?.id, productId: selectedProduct.id, sku: selectedProduct.sku, contact });
    }
    setConfirmed(true);
  }

  if (confirmed) return <section className="svc-form-panel svc-confirm" tabIndex={-1} ref={node => node?.focus()} role="status" aria-label="Confirmare demonstrativă">
    <CheckCircle2 aria-hidden="true" /><h2>{kind === "feedback" ? "Feedback simulat" : "Solicitare simulată"}</h2>
    <p>Acesta este mesajul de confirmare pentru fluxul demonstrativ.</p>
    <Link href="/service">Înapoi la Service</Link>
  </section>;

  return <form className="svc-request" onSubmit={submit} autoComplete="off" onInvalidCapture={event => {
    event.preventDefault();
    const field = event.currentTarget.querySelector<HTMLInputElement>("input:invalid, select:invalid, textarea:invalid");
    if (!field) return;
    field.focus();
    setError(field.validity.rangeUnderflow ? "Alege o dată preferată începând de astăzi."
      : field.validity.typeMismatch ? "Introdu o adresă de e-mail validă."
        : field.validity.patternMismatch ? "Verifică formatul câmpului evidențiat."
          : "Completează câmpul obligatoriu evidențiat.");
  }}>
    <p className="svc-notice">Formular demonstrativ. Folosește date de test. Trimiterea este simulată în browser.</p>
    {requiresContact && <fieldset className="svc-form-panel svc-form-grid">
      <legend>Vehicul</legend>
      <VehicleFields value={current} selectedGarage={garage} onGarage={(id, item) => {
        setGarage(id);
        setVehicle(item ?? emptyVehicle);
      }} onChange={next => { setVehicle(next); setGarage(""); }} />
    </fieldset>}

    {kind === "cerere-produs" && <fieldset className="svc-form-panel svc-form-grid"><legend>Produsul căutat</legend>
      {selectedProduct && <p className="svc-field-full"><Link href={productHref(selectedProduct.slug)}>{selectedProduct.name}</Link> · {selectedProduct.sku}</p>}
      <TextField name="description" label="Nume sau descrierea piesei" required />
      <Field name="code" label="Cod piesă (opțional)" initial={selectedProduct?.sku} />
      <TextField name="notes" label="Informații suplimentare (opțional)" />
    </fieldset>}

    {kind === "compatibilitate" && <fieldset className="svc-form-panel svc-form-grid"><legend>Piese și accesorii</legend>
      {universe && <p className="svc-field-full">Selecție orientativă pentru {universes.find(item => item.slug === universe)?.name}.</p>}
      <div className="svc-field"><label htmlFor="svc-part-query">Caută după nume sau cod</label>
        <input id="svc-part-query" type="search" value={query} onChange={event => setQuery(event.target.value)} />
      </div>
      <div className="svc-field"><label htmlFor="svc-part">Produs pentru verificare</label>
        <select id="svc-part" value={selected} onChange={event => setSelected(event.target.value)} required>
          <option value="">Alege produsul</option>
          {shortlist.map(item => <option key={item.slug} value={item.slug}>{item.name} · {item.sku}</option>)}
        </select>
      </div>
      {shortlist.length === 0 && <p className="svc-field-full">Nicio piesă găsită. Schimbă căutarea sau folosește formularul <Link href="/service/cerere-produs">Cerere produs</Link>.</p>}
      {selectedProduct && <div className="svc-notice svc-field-full" role="status">
        <strong>{compatibilityStatus}</strong>
        {verifiedMatch && !verifiedMatch.isFictional && <p>Verificat la {verifiedMatch.verifiedAt} · {verifiedMatch.source}</p>}
        {verifiedMatch?.requiredProductIds?.length ? <p>Montajul necesită și {verifiedMatch.requiredProductIds.map(id => { const product = products.find(item => item.id === id); return product ? <Link key={id} href={productHref(product.slug)}>{product.name} </Link> : <span key={id}>{id} </span>; })}</p> : null}
        {!verifiedMatch && <p>Compatibilitatea verificată necesită confirmarea echipei pentru vehiculul și versiunea exacte.</p>}
        <p>Cod produs {selectedProduct.sku}.</p>
      </div>}
    </fieldset>}

    {kind === "feedback" && <fieldset className="svc-form-panel svc-form-grid"><legend>Experiența ta</legend>
      <LocationField />
      <div className="svc-field"><label htmlFor="svc-rating">Evaluare generală</label>
        <select id="svc-rating" name="rating" required defaultValue="">
          <option value="">Alege evaluarea</option>
          {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} din 5</option>)}
        </select>
      </div>
      <TextField name="description" label="Mesaj" required />
      <Field name="phone" label="Telefon (opțional)" type="tel" />
    </fieldset>}

    {requiresContact && <fieldset className="svc-form-panel svc-form-grid"><legend>Date de contact</legend>
      <Field name="name" label="Nume" required />
      <Field name="phone" label="Telefon" type="tel" required />
      <Field name="email" label="E-mail (opțional)" type="email" />
    </fieldset>}
    {error && <p role="alert" className="svc-notice svc-error">{error}</p>}
    <button className="button button-orange" type="submit">{buttons[kind]} <ArrowRight aria-hidden="true" /></button>
  </form>;
}
