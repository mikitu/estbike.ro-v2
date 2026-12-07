"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { universes, type UniverseId } from "../../lib/adventure";
import { stores } from "../../lib/business";
import { serviceCategories, serviceVehicles, type ServiceVehicleType } from "../../lib/service/config";
import { serviceRequestRepository, validPreferredDate, validServicePhone } from "../../lib/service/requests";
import { normalizeSearch, productHref, type Compatibility } from "../../lib/shop/types";
import type { VehicleSnapshot } from "../../lib/service/requests";
import { evaluateCompatibility } from "../../lib/shop/compatibility";
import { saveGarageAppointment, useGarageVehicles } from "./garage-store";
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
export type FormKind = "programare" | "cerere-produs" | "compatibilitate" | "feedback";
const buttons: Record<FormKind, string> = {
  programare: "Solicită programarea", "cerere-produs": "Trimite cererea", compatibilitate: "Solicită verificarea", feedback: "Trimite feedbackul",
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

function RegistrationPreview() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return <div className="svc-field svc-field-full svc-attachment">
    <label htmlFor="svc-registration">Fotografie de test a documentului (opțional)</label>
    <input id="svc-registration" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="svc-file-help" onChange={event => {
      const picked = event.currentTarget.files?.[0];
      if (!picked) { setUrl(""); setError(""); return; }
      const accepted = ["image/jpeg", "image/png", "image/webp"].includes(picked.type) && picked.size > 0 && picked.size <= 5 * 1024 * 1024;
      if (!accepted) {
        event.currentTarget.value = "";
        setUrl("");
        setError("Alege o imagine JPG, PNG sau WebP de maximum 5 MB.");
        return;
      }
      setError("");
      setUrl(URL.createObjectURL(picked));
    }} />
    <small id="svc-file-help">Folosește o imagine de test. Previzualizarea apare doar în acest formular.</small>
    {error && <p role="alert">{error}</p>}
    {url && <Image unoptimized src={url} alt="Previzualizarea locală a imaginii selectate" width={260} height={160} onError={() => {
      setUrl("");
      setError("Imaginea nu poate fi afișată. Verifică fișierul și încearcă din nou.");
    }} />}
  </div>;
}

export function ServiceRequestForm({ kind, initial = {}, products = [], today }: {
  kind: FormKind;
  initial?: { vehicle?: ServiceVehicleType; date?: string; category?: string; garage?: string; product?: string; definition?: VehicleSnapshot };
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
  const [appointmentSaved, setAppointmentSaved] = useState(false);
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
    } else if (snapshot && kind === "programare") {
      const preferredDate = get("date");
      if (!validPreferredDate(preferredDate)) return fail("Alege o dată preferată începând de astăzi.");
      const categoryId = get("category");
      if (![...serviceCategories.map(item => item.id), "alta"].includes(categoryId)) return fail("Alege categoria lucrării.");
      if (!description) return fail("Descrie pe scurt lucrarea solicitată.");
      const result = serviceRequestRepository.simulate({ kind: "appointment", vehicle: snapshot, vehicleId: saved?.id, categoryId, description, notes, preferredDate, workshopLocationId: location, contact });
      setAppointmentSaved(saveGarageAppointment({ status: result.status, vehicle: snapshot, vehicleId: saved?.id, categoryId, preferredDate, workshopLocationId: location }));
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
    <p>{kind === "programare" ? "În fluxul real, recepția service te-ar contacta pentru a stabili programarea. Data aleasă este o preferință." : "Acesta este mesajul de confirmare pentru fluxul demonstrativ."}</p>
    {kind === "programare" && (appointmentSaved ? <p><Link href="/my-garage/programari">Vezi solicitarea în My Garage</Link></p> : <p>Browserul nu a permis salvarea solicitării în My Garage.</p>)}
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

    {kind === "programare" && <>
      <fieldset className="svc-form-panel svc-form-grid" id="lucrare">
        <legend>Lucrare solicitată</legend>
        <div className="svc-field svc-field-full"><label htmlFor="svc-job">Categorie service</label>
          <select id="svc-job" name="category" defaultValue={initial.category ?? ""} required>
            <option value="">Alege categoria</option>
            {serviceCategories.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            <option value="alta">Altă lucrare</option>
          </select>
        </div>
        <TextField name="description" label="Descrierea lucrării" required />
        <TextField name="notes" label="Observații suplimentare (opțional)" />
      </fieldset>
      <fieldset className="svc-form-panel svc-form-grid"><legend>Dată și locație</legend>
        <div className="svc-field"><label htmlFor="svc-date">Data preferată</label>
          <input id="svc-date" type="date" name="date" defaultValue={initial.date} min={today} required />
          <small>Data rămâne o preferință până la confirmarea echipei.</small>
        </div>
        <LocationField />
        <RegistrationPreview />
      </fieldset>
    </>}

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
