"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft, ArrowRight, Bike, CalendarDays, Check, CheckCircle2, ClipboardList, Gauge, Home, Info, MapPin,
  Pencil, Search, Send, ShieldCheck, SlidersHorizontal, Snowflake, ToolCase, UserRound, Warehouse, Wrench,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import type { PublicServiceInput, PublicServiceLocation, PublicServiceReceipt, PublicServiceVariant } from "../../../../packages/api-client";
import { universes, type UniverseId } from "../../lib/adventure";
import { asset, shop } from "../../lib/home";
import { serviceCategories, serviceUniverses, serviceVehicles, type ServiceVehicleType } from "../../lib/service/config";
import { validPreferredDate, validServicePhone } from "../../lib/service/requests";
import { bookingCaptcha } from "./booking-captcha";
import { BookingFacts, BookingSelect, BookingUploads, DateCalendar, displayDate, type BookingAttachment } from "./booking-controls";

const steps = ["Vehiculul tău", "Lucrarea solicitată", "Dată și locație", "Verificare și trimitere"];
const stepIcons = [Bike, Wrench, CalendarDays, ClipboardList];
const serviceIcons = { intretinere: Wrench, frane: Gauge, suspensie: SlidersHorizontal, diagnoza: Search, upgrade: ToolCase, sezonier: Snowflake, alta: Pencil };
type Category = PublicServiceInput["categoryId"];
const categories = [...serviceCategories, { id: "alta" as const, title: "Altă lucrare", description: "" }];
const categoryOrder: Record<UniverseId, Category[]> = {
  moto: ["intretinere", "diagnoza", "frane", "suspensie", "upgrade", "sezonier", "alta"],
  velo: ["intretinere", "frane", "suspensie", "diagnoza", "upgrade", "sezonier", "alta"],
  "atv-ssv": ["intretinere", "suspensie", "diagnoza", "frane", "upgrade", "sezonier", "alta"],
  snow: ["intretinere", "diagnoza", "suspensie", "sezonier", "frane", "upgrade", "alta"],
  marine: ["intretinere", "diagnoza", "sezonier", "upgrade", "alta"],
};
const universeLabel = (item: (typeof universes)[number]) => item.slug === "velo" ? "VELO" : item.name;
const distinct = (options: { value: string; label: string }[]) => Array.from(new Map(options.map(option => [option.value, option])).values());
const receiptKey = "estbike.service.receipt";
const receiptChanged = "estbike:service-receipt";
const receiptParam = "solicitare";
type BookingReceipt = PublicServiceReceipt & { universe: UniverseId };
const preferenceNotice = "Data selectată reprezintă o preferință. Programarea va fi confirmată de echipa EST BIKE.";
const clean = (value: string) => value.trim() || undefined;
const otherManufacturer = "__other__";

function subscribeReceipt(listener: () => void) {
  window.addEventListener(receiptChanged, listener);
  window.addEventListener("popstate", listener);
  return () => {
    window.removeEventListener(receiptChanged, listener);
    window.removeEventListener("popstate", listener);
  };
}
function receiptReference() {
  return new URLSearchParams(window.location.search).get(receiptParam);
}
function readReceipt() {
  if (!receiptReference()) return null;
  try { return sessionStorage.getItem(receiptKey); } catch { return null; }
}
function updateReceipt(receipt?: BookingReceipt) {
  const url = new URL(window.location.href);
  if (receipt) url.searchParams.set(receiptParam, receipt.reference);
  else url.searchParams.delete(receiptParam);
  window.history.replaceState(window.history.state, "", url);
  try {
    if (receipt) sessionStorage.setItem(receiptKey, JSON.stringify(receipt));
    else sessionStorage.removeItem(receiptKey);
  } catch { /* Confirmation can still be displayed on this page. */ }
  window.dispatchEvent(new Event(receiptChanged));
}

type LoadState<T> = { data?: T; failed?: boolean };
function useBookingData<T>(url: string, retry: number) {
  const key = url + ":" + retry;
  const [result, setResult] = useState<{ key: string; state: LoadState<T> }>();
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      setResult({ key, state: { data: await response.json() } });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ key, state: { failed: true } });
    });
    return () => controller.abort();
  }, [key, url]);
  return result?.key === key ? result.state : {};
}

function ReviewItem({ icon, title, onEdit, children }: { icon: ReactNode; title: string; onEdit: () => void; children: ReactNode }) {
  return <div className="booking-review-item"><div className="booking-review-icon">{icon}</div>
    <div className="booking-review-body"><h3>{title}</h3>{children}</div>
    <button type="button" className="site-action booking-edit" onClick={onEdit} aria-label={"Editează " + title.toLowerCase()}><Pencil/>Editează</button>
  </div>;
}

export function BookingWizard({ initial, today, captchaKey, localBooking, profile, brands }: {
  initial: { universe: UniverseId; type?: ServiceVehicleType; variantId?: string; date?: string; category?: Category };
  today: string; captchaKey: string; localBooking: boolean; profile?: { email?: string; phone?: string; name?: string };
  brands: readonly { name: string; universeIds: readonly UniverseId[] }[];
}) {
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [universe, setUniverse] = useState(initial.universe);
  const [preferredMethod, setMethod] = useState<"catalogue" | "manual">("catalogue");
  const [type, setType] = useState(initial.type ?? serviceUniverses[initial.universe].vehicle);
  const [manual, setManual] = useState({ manufacturer: "", model: "", year: "", version: "" });
  const [enterOtherManufacturer, setEnterOtherManufacturer] = useState(false);
  const [selection, setSelection] = useState({ manufacturer: "", model: "", year: "", variant: initial.variantId ?? "" });
  const [category, setCategory] = useState<Category | "">(
    initial.category && categoryOrder[initial.universe].includes(initial.category) ? initial.category : "",
  );
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<BookingAttachment[]>([]);
  const [location, setLocation] = useState("");
  const [preferredDate, setPreferredDate] = useState(initial.date ?? "");
  const [alternativeDate, setAlternativeDate] = useState("");
  const [flexibleDate, setFlexibleDate] = useState(false);
  const [contact, setContact] = useState({ name: profile?.name ?? "", phone: profile?.phone ?? "", email: profile?.email ?? "" });
  const [sendCopy, setSendCopy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [locationRetry, setLocationRetry] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt>();
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const pendingRef = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const focusStep = useRef(false);
  const endpoint = "/api/service-requests";

  const storedReceipt = useSyncExternalStore(subscribeReceipt, readReceipt, () => null);
  const reference = useSyncExternalStore(subscribeReceipt, receiptReference, () => null);
  let result = reference === receipt?.reference ? receipt : undefined;
  if (!result && storedReceipt && reference) {
    try {
      const saved = JSON.parse(storedReceipt) as BookingReceipt;
      if (saved.reference === reference && /^SR-\d+$/.test(reference)) result = saved;
    } catch { /* An invalid browser value has no effect on the wizard. */ }
  }

  const catalogue = useBookingData<PublicServiceVariant[]>(endpoint + "?universe=" + universe, retry);
  const locations = useBookingData<PublicServiceLocation[]>(endpoint, locationRetry);
  const catalogueEmpty = catalogue.data?.length === 0;
  const method = catalogueEmpty ? "manual" : preferredMethod;
  const records = catalogue.data ?? [];
  const variant = records.find(item => item.id === selection.variant);
  const manufacturerId = variant?.manufacturerId ?? selection.manufacturer;
  const modelId = variant?.vehicleId ?? selection.model;
  const modelYear = variant ? String(variant.year) : selection.year;
  const manufacturers = distinct(records.map(record => ({ value: record.manufacturerId, label: record.manufacturer })));
  const manufacturerNames = brands.filter(brand => brand.universeIds.includes(universe)).map(brand => brand.name)
    .sort((a, b) => a.localeCompare(b, "ro"));
  const needsManufacturerName = enterOtherManufacturer || (manual.manufacturer !== "" && !manufacturerNames.includes(manual.manufacturer));
  const manualManufacturerOptions = [...manufacturerNames.map(name => ({ value: name, label: name })),
    { value: otherManufacturer, label: "Alt producător" }];
  const models = distinct(records.filter(record => record.manufacturerId === manufacturerId).map(record => ({ value: record.vehicleId, label: record.model })));
  const years = distinct(records.filter(record => record.vehicleId === modelId).map(record => ({ value: String(record.year), label: String(record.year) })));
  const configurations = records.filter(record => record.vehicleId === modelId && String(record.year) === modelYear)
    .map(record => ({ value: record.id, label: record.configuration }));
  const vehicleTypes = serviceVehicles.filter(item => item.universe === universe).map(item => ({ value: item.value, label: item.label }));
  const currentUniverse = universes.find(item => item.slug === (result?.universe ?? universe))!;
  const selectedLocation = locations.data?.find(item => item.id === location);
  const locationName = selectedLocation?.name;
  const vehicleName = method === "catalogue" ? [variant?.manufacturer, variant?.model].filter(Boolean).join(" ")
    : [clean(manual.manufacturer), clean(manual.model)].filter(Boolean).join(" ");
  const vehicleVersion = method === "catalogue" ? [variant?.year, variant?.configuration].filter(Boolean).join(" · ")
    : [manual.year, clean(manual.version)].filter(Boolean).join(" · ");
  const serviceName = categories.find(item => item.id === category)?.title;
  const StepIcon = stepIcons[step];

  useEffect(() => {
    if (focusStep.current) { heading.current?.focus(); focusStep.current = false; }
  }, [step, result]);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);

  function go(next: number) {
    if (pendingRef.current || next === step) return;
    setError("");
    focusStep.current = true;
    if (next === 2) setLocationRetry(value => value + 1);
    setStep(next);
  }

  function selectUniverse(next: UniverseId) {
    if (next === universe) return;
    setUniverse(next);
    setType(serviceUniverses[next].vehicle);
    setSelection({ manufacturer: "", model: "", year: "", variant: "" });
    if (category && !categoryOrder[next].includes(category)) setCategory("");
    setCompleted(0);
  }

  function validateStep(index: number) {
    if (index === 0) {
      if (method === "catalogue" && !variant) return "Alege producătorul, modelul, anul și configurația vehiculului.";
      if (method === "manual") {
        if (!clean(manual.manufacturer) || !clean(manual.model)) return "Completează producătorul și modelul.";
        if (manual.year && (!/^\d{4}$/.test(manual.year) || Number(manual.year) < 1880 || Number(manual.year) > Number(today.slice(0, 4)) + 1)) {
          return "Introdu un an de fabricație valid.";
        }
      }
    }
    if (index === 1) {
      if (!category || !categoryOrder[universe].includes(category)) return "Alege categoria lucrării.";
      if (!clean(description)) return "Descrie pe scurt lucrarea solicitată.";
    }
    if (index === 2) {
      if (!locationName) return "Alege locația de service.";
      if (!validPreferredDate(preferredDate)) return "Alege o dată preferată începând de astăzi.";
      if (alternativeDate && (!validPreferredDate(alternativeDate) || alternativeDate === preferredDate)) return "Alege o dată alternativă diferită, începând de astăzi.";
    }
    if (index === 3) {
      if (!clean(contact.name)) return "Completează numele.";
      if (!validServicePhone(contact.phone)) return "Introdu un număr de telefon valid, cu 7–15 cifre.";
      if (sendCopy && !clean(contact.email)) return "Introdu o adresă de e-mail pentru a primi copia.";
    }
    return "";
  }

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    if (step < 3) {
      const invalid = validateStep(step);
      if (invalid) { setError(invalid); return; }
      setCompleted(Math.max(completed, step + 1));
      go(step + 1);
      return;
    }
    for (let index = 0; index < steps.length; index++) {
      const invalid = validateStep(index);
      if (invalid) { go(index); setError(invalid); return; }
    }
    const payload: Omit<PublicServiceInput, "captchaToken"> = {
      universe,
      vehicle: method === "catalogue" ? { method, variantId: selection.variant, type } : {
        method, type, manufacturer: manual.manufacturer.trim(), model: manual.model.trim(),
        year: clean(manual.year), version: clean(manual.version),
      },
      categoryId: category as Category, description: description.trim(), notes: clean(notes), workshopLocationId: location,
      preferredDate, alternativeDate: clean(alternativeDate), flexibleDate,
      contact: { name: contact.name.trim(), phone: contact.phone.trim(), email: clean(contact.email) },
      sendCopy: sendCopy || undefined,
    };
    const identity = JSON.stringify([payload, files.map(file => file.id)]);
    if (identity !== attempt.current?.payload) attempt.current = { payload: identity, key: crypto.randomUUID() };
    pendingRef.current = true;
    setPending(true);
    setError("");
    try {
      const captchaToken = localBooking ? "local-development" : await bookingCaptcha(captchaKey);
      const body = new FormData();
      body.set("payload", JSON.stringify({ ...payload, captchaToken }));
      files.forEach(({ file }) => body.append("attachments", file));
      const response = await fetch(endpoint, { method: "POST", body, headers: { "idempotency-key": attempt.current.key },
        signal: AbortSignal.timeout(90000) });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.reference !== "string") {
        setError(data?.message ?? (response.status === 413
          ? "Atașamentele depășesc limita permisă. Redu dimensiunea lor și încearcă din nou."
          : "Solicitarea nu a putut fi trimisă. Încearcă din nou."));
        return;
      }
      const confirmed: BookingReceipt = { ...data, universe };
      focusStep.current = true;
      resetDraft();
      setReceipt(confirmed);
      updateReceipt(confirmed);
    } catch (failure) {
      setError(failure instanceof Error && failure.message.startsWith("Verificarea")
        ? failure.message : "Solicitarea nu a putut fi trimisă. Încearcă din nou.");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  function resetDraft() {
    setStep(0);
    setUniverse(initial.universe);
    setMethod("catalogue");
    setType(initial.type ?? serviceUniverses[initial.universe].vehicle);
    setCompleted(0);
    setSelection({ manufacturer: "", model: "", year: "", variant: "" });
    setManual({ manufacturer: "", model: "", year: "", version: "" });
    setEnterOtherManufacturer(false);
    setCategory("");
    setDescription("");
    setNotes("");
    setFiles([]);
    setLocation("");
    setPreferredDate("");
    setAlternativeDate("");
    setFlexibleDate(false);
    setSendCopy(false);
    setContact({ name: profile?.name ?? "", phone: profile?.phone ?? "", email: profile?.email ?? "" });
    setError("");
    attempt.current = null;
  }

  function reset() {
    focusStep.current = true;
    setReceipt(undefined);
    updateReceipt();
    resetDraft();
  }

  return <main id="continut" className="booking">
    <div className="booking-hero" style={{ "--booking-photo": "url(" + asset(currentUniverse.image) + ")" } as React.CSSProperties}>
      <div className="shell booking-hero-content">
        <nav className="booking-crumbs" aria-label="Fir de navigare">
          <Link href="/" aria-label="Acasă"><Home size={17}/></Link><span aria-hidden="true">/</span>
          <Link href="/service">Service &amp; Workshop</Link><span aria-hidden="true">/</span><span aria-current="page">Programare service</span>
        </nav>
        <div className="booking-title"><p>{universeLabel(currentUniverse)}</p><h1 className="site-page-title">Programare service</h1></div>
        <p className="booking-intro" aria-live="polite">
          {!result && serviceName
            ? <>Serviciu ales <strong>{serviceName}</strong></>
            : "Solicită o intervenție de service, întreținere sau reparații în patru pași."}
        </p>
      </div>
    </div>
    <div className="shell booking-content">
      {localBooking && <p className="booking-message booking-local"><Info/>Mediu local de test. Catalogul include configurații demonstrative, iar solicitările se salvează local.</p>}
      {!result && <ol className="booking-progress" aria-label="Pașii solicitării">{steps.map((label, index) => <li key={label}>
        <button type="button" disabled={index > completed || pending} aria-current={index === step ? "step" : undefined}
          data-complete={completed > index} onClick={() => go(index)}>
          <span className="booking-step-number">{completed > index && index !== step ? <Check size={16} aria-label="Completat"/> : index + 1}</span>
          <span>{label}</span>
        </button>
      </li>)}</ol>}
      <div className="booking-layout">
        {result ? <section className="site-panel booking-panel booking-success" role="status">
          <CheckCircle2 size={48} aria-hidden="true"/>
          <h2 ref={heading} tabIndex={-1}>Solicitarea a fost înregistrată</h2>
          <div><p>Referința solicitării</p><strong>{result.reference}</strong></div>
          <p>Echipa EST BIKE te va contacta pentru a confirma detaliile și data programării.</p>
          {result.copyStatus === "sent" && <p>Copia solicitării a fost trimisă pe e-mail.</p>}
          {result.copyStatus === "failed" && <p className="booking-message booking-error"><Info/>Copia nu a putut fi trimisă pe e-mail. Poți folosi referința de mai sus.</p>}
          {result.copyStatus === "pending" && <p>Trimiterea copiei pe e-mail nu a fost încă confirmată.</p>}
          <div className="booking-actions"><Link href="/service" className="site-action">Înapoi la Service</Link>
            <button type="button" className="site-action site-action-primary" onClick={reset}>Solicitare nouă<ArrowRight/></button></div>
        </section> : <form className="site-panel booking-panel" onSubmit={advance} aria-busy={pending}>
          <header className="booking-section">
            <StepIcon size={34} aria-hidden="true"/><div>
              <h2 ref={heading} tabIndex={-1}>{step === 3 ? "Verifică detaliile solicitării" : steps[step]}</h2>
              <p>{["Spune-ne ce vehicul aduci la service.", "Spune-ne de ce intervenție ai nevoie.", "Alege atelierul și data preferată.", "Verifică datele înainte de a trimite solicitarea către echipa EST BIKE."][step]}</p>
            </div>
          </header>

          {step === 0 && <>
            <div className="booking-methods" role="group" aria-label="Identificarea vehiculului">
              <button className="booking-choice" type="button" disabled><Warehouse/><strong>Alege din My Garage</strong><span>Vehicule salvate în cont</span><small>În curând</small></button>
              <button className="booking-choice" type="button" aria-pressed={method === "catalogue"} disabled={catalogueEmpty} onClick={() => { setMethod("catalogue"); setError(""); }}>
                <Search/><strong>Identifică vehiculul</strong><span>Selectează din catalogul EST BIKE.</span>{method === "catalogue" && <Check className="booking-choice-check"/>}
              </button>
              <button className="booking-choice" type="button" aria-pressed={method === "manual"} onClick={() => { setMethod("manual"); setError(""); }}>
                <Pencil/><strong>Introdu datele manual</strong><span>Completează detaliile vehiculului.</span>{method === "manual" && <Check className="booking-choice-check"/>}
              </button>
            </div>
            <div className="booking-section-body">
              <h3>{method === "catalogue" ? "Selectează vehiculul din catalog" : "Datele vehiculului"}</h3>
              <div className="booking-fields booking-fields-three">
                <BookingSelect label="Univers" value={universe} onChange={value => selectUniverse(value as UniverseId)}
                  options={universes.map(item => ({ value: item.slug, label: universeLabel(item) }))}/>
                {method === "catalogue" ? <>
                  <BookingSelect label="Producător *" value={manufacturerId} disabled={!manufacturers.length}
                    placeholder={!catalogue.data && !catalogue.failed ? "Se încarcă…" : "Alege producătorul"}
                    options={manufacturers} onChange={manufacturer => setSelection({ manufacturer, model: "", year: "", variant: "" })}/>
                  <BookingSelect label="Model *" value={modelId} disabled={!manufacturerId} options={models}
                    onChange={model => setSelection({ manufacturer: manufacturerId, model, year: "", variant: "" })}/>
                  <BookingSelect label="An model *" value={modelYear} disabled={!modelId} options={years}
                    onChange={year => setSelection({ manufacturer: manufacturerId, model: modelId, year, variant: "" })}/>
                  <div className={vehicleTypes.length === 1 ? "booking-field-double" : undefined}><BookingSelect label="Configurație / versiune *" value={selection.variant}
                    disabled={!modelYear} options={configurations} onChange={value => setSelection({ manufacturer: manufacturerId, model: modelId, year: modelYear, variant: value })}/></div>
                  {vehicleTypes.length > 1 && <BookingSelect label="Tip vehicul" value={type} options={vehicleTypes} onChange={value => setType(value as ServiceVehicleType)}/>}
                </> : <>
                  <BookingSelect label="Tip vehicul" value={type} options={vehicleTypes} onChange={value => setType(value as ServiceVehicleType)}/>
                  <BookingSelect label="Producător *" value={needsManufacturerName ? otherManufacturer : manual.manufacturer}
                    placeholder="Alege producătorul" options={manualManufacturerOptions} onChange={name => {
                      setEnterOtherManufacturer(name === otherManufacturer);
                      setManual({ ...manual, manufacturer: name === otherManufacturer ? "" : name });
                    }}/>
                  {needsManufacturerName && <label className="booking-field">Numele producătorului *<input value={manual.manufacturer} maxLength={120} required
                    onChange={event => setManual({ ...manual, manufacturer: event.target.value })}/></label>}
                  <label className="booking-field">Model *<input value={manual.model} maxLength={120} required
                    onChange={event => setManual({ ...manual, model: event.target.value })}/></label>
                  <label className="booking-field">An de fabricație<input value={manual.year} inputMode="numeric" maxLength={4}
                    onChange={event => setManual({ ...manual, year: event.target.value })}/></label>
                  <label className="booking-field">Configurație / versiune<input value={manual.version} maxLength={120}
                    onChange={event => setManual({ ...manual, version: event.target.value })}/></label>
                </>}
              </div>
              {method === "catalogue" && <>
                {catalogue.failed && <p className="booking-message" role="status"><Info/>Catalogul este temporar indisponibil.
                  <button className="booking-text-action" type="button" onClick={() => setRetry(retry + 1)}>Reîncearcă</button></p>}
                <p className="booking-hint">Nu găsești producătorul sau modelul?{" "}
                  <button className="booking-text-action" type="button" onClick={() => {
                    setEnterOtherManufacturer(false);
                    setManual({ ...manual, manufacturer: manufacturers.find(item => item.value === manufacturerId)?.label ?? manual.manufacturer,
                      model: models.find(item => item.value === modelId)?.label ?? manual.model, year: modelYear || manual.year });
                    setMethod("manual"); setError("");
                  }}>Introdu datele manual</button></p>
              </>}
            </div>
          </>}

          {step === 1 && <>
            <div className="booking-vehicle-strip"><Bike/><div><strong>{vehicleName}</strong><span>{vehicleVersion}</span></div>
              <button type="button" className="site-action" onClick={() => go(0)}><Pencil/>Schimbă vehiculul</button></div>
            <div className="booking-section-body">
              <h3 id="booking-categories">Alege categoria serviciului *</h3>
              <div className="booking-categories" role="group" aria-labelledby="booking-categories">{categoryOrder[universe].map(id => {
                const Icon = serviceIcons[id];
                return <button className="booking-choice" type="button" aria-pressed={category === id} key={id} onClick={() => setCategory(id)}>
                  <Icon aria-hidden="true"/><strong>{categories.find(item => item.id === id)?.title}</strong>{category === id && <Check className="booking-choice-check"/>}</button>;
              })}</div>
            </div>
            <div className="booking-section-body">
              <label className="booking-field">Descrie lucrarea de care ai nevoie *
                <textarea rows={4} maxLength={1000} required value={description} placeholder="Ce ai observat sau ce intervenție dorești?"
                  onChange={event => setDescription(event.target.value)}/></label>
              <small className="booking-counter">{description.length} / 1000</small>
              <label className="booking-field">Observații suplimentare (opțional)
                <textarea rows={2} maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)}/></label>
            </div>
            <BookingUploads files={files} onChange={setFiles} localBooking={localBooking}/>
          </>}

          {step === 2 && <>
            <div className="booking-section-body">
              <BookingSelect label="Locație service *" value={location} disabled={!locations.data?.length} onChange={setLocation}
                placeholder={!locations.data && !locations.failed ? "Se încarcă…" : "Alege locația"} options={(locations.data ?? []).map(item => ({ value: item.id, label: item.name }))}/>
              {selectedLocation?.address && <p className="booking-hint">{selectedLocation.address}</p>}
              {(locations.failed || locations.data?.length === 0) && <p className="booking-message" role="status"><Info/>
                {locations.failed ? "Locațiile nu au putut fi încărcate." : "Nu există momentan locații de service configurate."}
                <button className="booking-text-action" type="button" onClick={() => setLocationRetry(value => value + 1)}>Reîncearcă</button></p>}
            </div>
            <div className="booking-date-grid">
              <DateCalendar label="Data preferată *" value={preferredDate} today={today} excluded={alternativeDate} onChange={setPreferredDate}/>
              <div className="booking-date-side">
                <DateCalendar label="Dată alternativă (opțional)" value={alternativeDate} today={today} excluded={preferredDate} onChange={setAlternativeDate} optional/>
                <label className="booking-check"><input type="checkbox" checked={flexibleDate} onChange={event => setFlexibleDate(event.target.checked)}/>
                  <span><strong>Sunt flexibil(ă) cu data</strong><small>Echipa EST BIKE mă poate contacta pentru a stabili o altă dată.</small></span></label>
              </div>
            </div>
            <p className="booking-message booking-preference"><Info/>{preferenceNotice}</p>
          </>}

          {step === 3 && <>
            <div className="booking-review">
              <ReviewItem icon={<Bike/>} title="Vehiculul tău" onEdit={() => go(0)}><strong>{vehicleName}</strong><p>{vehicleVersion}</p></ReviewItem>
              <ReviewItem icon={<Wrench/>} title="Lucrarea solicitată" onEdit={() => go(1)}><strong>{serviceName}</strong>
                <p>{description}</p>{notes && <p>{notes}</p>}
                {!!files.length && <ul>{files.map(({ id, file }) => <li key={id}>{file.name}</li>)}</ul>}</ReviewItem>
              <ReviewItem icon={<CalendarDays/>} title="Dată și locație" onEdit={() => go(2)}>
                <p>{locationName}</p><p>{displayDate(preferredDate)}{alternativeDate ? " · Alternativă: " + displayDate(alternativeDate) : ""}
                  {flexibleDate ? " · Dată flexibilă" : ""}</p>
              </ReviewItem>
              <div className="booking-review-item booking-contact"><div className="booking-review-icon"><UserRound/></div>
                <div className="booking-review-body"><h3>Date de contact</h3>
                  <div className="booking-fields booking-fields-three">
                    <label className="booking-field">Nume *<input required autoComplete="name" value={contact.name} maxLength={100}
                      onChange={event => setContact({ ...contact, name: event.target.value })}/></label>
                    <label className="booking-field">Telefon *<input type="tel" required autoComplete="tel" value={contact.phone} maxLength={25}
                      onChange={event => setContact({ ...contact, phone: event.target.value })}/></label>
                    <label className="booking-field">{sendCopy ? "E-mail *" : "E-mail (opțional)"}
                      <input type="email" required={sendCopy} autoComplete="email" value={contact.email} maxLength={120}
                        onChange={event => setContact({ ...contact, email: event.target.value })}/></label>
                  </div>
                  <label className="booking-check booking-copy">
                    <input type="checkbox" checked={sendCopy} onChange={event => setSendCopy(event.target.checked)}/>
                    <span>Trimite-mi o copie pe e-mail</span>
                  </label>
                </div>
              </div>
            </div>
            <p className="booking-hint">Echipa EST BIKE va folosi datele de contact pentru a răspunde solicitării.{" "}
              <a href={shop + "/politica-de-confidentialitate-gdpr"}>Politica de confidențialitate</a></p>
            <p className="booking-message booking-preference"><Info/>{preferenceNotice}</p>
          </>}
          {error && <p ref={errorRef} tabIndex={-1} className="booking-message booking-error" role="alert"><Info/>{error}</p>}
          <div className="booking-actions">
            {step > 0 && <button type="button" className="site-action" disabled={pending} onClick={() => go(step - 1)}><ArrowLeft/>Înapoi</button>}
            <button type="submit" className="site-action site-action-primary" disabled={pending}>
              {pending ? "Se trimite…" : step === 3 ? "Trimite solicitarea" : "Continuă"}{step === 3 ? <Send/> : <ArrowRight/>}</button>
          </div>
        </form>}

        <aside className="site-panel booking-context" aria-label="Context și rezumat">
          <Image src={asset(currentUniverse.image)} alt="" width={760} height={420} sizes="(min-width: 960px) 34vw, 92vw" priority/>
          <div className="booking-context-body">
            <h2 className="site-section-title">Service &amp; Workshop <span>· {universeLabel(currentUniverse)}</span></h2>
            <p>{serviceUniverses[currentUniverse.slug].description}</p>
            {result ? <div className="booking-context-note"><CalendarDays/><strong>Programarea devine definitivă după confirmarea echipei EST BIKE.</strong></div>
              : <div className="booking-context-summary">
                <h3><ClipboardList/>Rezumat solicitare</h3>
                <BookingFacts>
                  <div><dt><Bike/>Vehicul</dt><dd>{vehicleName || "De completat"}{vehicleVersion && <small>{vehicleVersion}</small>}</dd></div>
                  <div><dt><Wrench/>Lucrare</dt><dd>{serviceName || "De completat"}</dd></div>
                  <div><dt><MapPin/>Locație</dt><dd>{locationName || "De completat"}</dd></div>
                  <div><dt><CalendarDays/>Dată preferată</dt><dd>{displayDate(preferredDate) || "De completat"}
                    {alternativeDate && <small>Alternativă · {displayDate(alternativeDate)}</small>}{flexibleDate && <small>Dată flexibilă</small>}</dd></div>
                </BookingFacts>
              </div>}
            {!result && <div className="booking-context-note"><ShieldCheck/><strong>Programarea devine definitivă după confirmarea echipei EST BIKE.</strong></div>}
          </div>
        </aside>
      </div>
    </div>
  </main>;
}
