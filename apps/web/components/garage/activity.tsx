"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { stores } from "../../lib/business";
import { documentTypes, type GarageData, type Reminder } from "../../lib/garage/data";
import { activeRequest, formatGarageDate, formatGarageNumber, serviceTitle, vehicleName } from "../../lib/garage/helpers";
import { serviceCategories } from "../../lib/service/config";
import { todayInRomania, type SavedVehicle } from "../../lib/service/requests";
import { cancelGarageAppointment, removeReminder, saveReminder, saveServiceRecord } from "../service/garage-store";
import { AppointmentLine, GarageEmpty, GarageNote, HistoryLine, ReminderLine, garageAdd, garageSection, scheduleService, vehicleUrl } from "./shared";

const textField = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export function VehicleOptions({ vehicles, empty = "Toate vehiculele" }: { vehicles: readonly SavedVehicle[]; empty?: string }) {
  return <><option value="">{empty}</option>{vehicles.map(vehicle => <option value={vehicle.id} key={vehicle.id}>{vehicleName(vehicle)}</option>)}</>;
}
function Categories({ empty }: { empty?: string }) {
  return <><option value="">{empty ?? "Alege categoria"}</option>{serviceCategories.map(category => <option value={category.id} key={category.id}>{category.title}</option>)}<option value="alta">Altă lucrare</option></>;
}
function Locations({ empty = "Toate locațiile" }: { empty?: string }) {
  return <><option value="">{empty}</option>{stores.map(store => <option value={store.slug} key={store.slug}>{store.name}</option>)}</>;
}

export function Appointments({ data, selected }: { data: GarageData; selected: string }) {
  const [filter, setFilter] = useState(selected);
  const [feedback, setFeedback] = useState("");
  const vehicle = data.vehicles.find(item => item.id === filter);
  const items = data.appointments.filter(item => !filter || item.vehicleId === filter);
  return <section className="site-panel garage-block">
    <GarageNote>Solicitări demonstrative. Data preferată rămâne în așteptare până la confirmarea atelierului într-un flux real.</GarageNote>
    <div className="garage-form garage-actions"><label>Vehicul<select value={filter} onChange={event => setFilter(event.target.value)}><VehicleOptions vehicles={data.vehicles} /></select></label>
      <Link className="site-action site-action-primary" href={scheduleService(vehicle)}>Programează service</Link></div>
    {feedback && <p className="garage-note" role="status">{feedback}</p>}
    {items.length ? items.map(item => <div className="garage-entry" key={item.id}><AppointmentLine item={item} />
      {activeRequest(item.status) && <button className="garage-text-link" type="button" onClick={() => {
        if (!window.confirm("Sigur vrei să anulezi această solicitare de service?")) return;
        setFeedback(cancelGarageAppointment(item.id) ? "Solicitarea demonstrativă a fost anulată." : "Modificarea nu a putut fi salvată.");
      }}>Anulează solicitarea</button>}
    </div>) : <GarageEmpty>Nicio solicitare pentru această selecție.</GarageEmpty>}
  </section>;
}

function ReminderForm({ item, vehicles, selected, onClose }: { item?: Reminder; vehicles: readonly SavedVehicle[]; selected: string; onClose: (message?: string) => void }) {
  const [trigger, setTrigger] = useState<Reminder["trigger"]>(item?.trigger ?? "date");
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const due = trigger === "date" ? textField(form, "due") : Number(textField(form, "due"));
    const title = textField(form,"title");
    const vehicleId = textField(form,"vehicle");
    if (!title || !vehicles.some(vehicle => vehicle.id === vehicleId)) return setError("Alege vehiculul și scrie un titlu.");
    if (!saveReminder({ id: item?.id ?? crypto.randomUUID(), vehicleId, title, categoryId: textField(form,"category") || "alta", trigger, due, source: item?.source ?? "customer", completedAt: item?.completedAt })) return setError("Alerta nu a putut fi salvată.");
    onClose("Alerta a fost salvată.");
  }
  return <form className="garage-form garage-edit" onSubmit={submit}>
    <h2>{item ? "Editează alerta" : "Adaugă alertă"}</h2>
    <div className="garage-fields">
      <label>Titlu<input name="title" required maxLength={90} defaultValue={item?.title} /></label>
      <label>Vehicul<select name="vehicle" defaultValue={item?.vehicleId ?? selected} required><VehicleOptions vehicles={vehicles} empty="Alege vehiculul" /></select></label>
      <label>Categorie service<select name="category" defaultValue={item?.categoryId ?? "intretinere"}><Categories /></select></label>
      <label>Termen în funcție de<select name="trigger" value={trigger} onChange={event => setTrigger(event.target.value as Reminder["trigger"])}><option value="date">Dată calendaristică</option><option value="km">Kilometraj</option><option value="hours">Ore motor</option></select></label>
      <label>{trigger === "date" ? "Data scadentă" : trigger === "km" ? "Kilometraj la termen (km)" : "Ore motor la termen"}<input key={trigger} name="due" type={trigger === "date" ? "date" : "number"} min={trigger !== "date" ? 0 : undefined} max={trigger !== "date" ? 10000000 : undefined} step={trigger === "hours" ? ".1" : undefined} required defaultValue={item?.trigger === trigger ? item.due : undefined} /></label>
    </div>
    {error && <p role="alert" className="garage-error">{error}</p>}
    <div className="garage-actions"><button className="site-action site-action-primary" type="submit">Salvează alerta</button><button className="site-action" type="button" onClick={() => onClose()}>Renunță</button></div>
  </form>;
}
export function Maintenance({ data, selected }: { data: GarageData; selected: string }) {
  const [filter, setFilter] = useState(selected);
  const [edit, setEdit] = useState("");
  const [feedback, setFeedback] = useState("");
  const reminders = data.reminders.filter(item => !filter || item.vehicleId === filter);
  const editing = data.reminders.find(item => item.id === edit);
  return <section className="site-panel garage-block">
    <GarageNote>Termenele de exemplu sunt orientative. Poți seta propriile alerte pe dată, kilometraj sau ore motor.</GarageNote>
    <div className="garage-form garage-actions"><label>Vehicul<select value={filter} onChange={event => setFilter(event.target.value)}><VehicleOptions vehicles={data.vehicles} /></select></label>
      {data.vehicles.length ? <button className="site-action site-action-primary" onClick={() => { setEdit("new"); setFeedback(""); }} type="button">Adaugă alertă</button> : <Link className="site-action site-action-primary" href={garageAdd}>Adaugă un vehicul</Link>}</div>
    {feedback && <p className="garage-note" role="status">{feedback}</p>}
    {edit && <ReminderForm key={edit} item={editing} vehicles={data.vehicles} selected={filter} onClose={message => { setEdit(""); if (message) setFeedback(message); }} />}
    {!reminders.length && <GarageEmpty>Nicio alertă pentru această selecție.</GarageEmpty>}
    {reminders.map(item => {
      const vehicle = data.vehicles.find(vehicle => vehicle.id === item.vehicleId);
      return vehicle && <div className="garage-entry" key={item.id}>
        <ReminderLine item={item} vehicle={vehicle} />
        <div className="garage-actions">
          {!item.completedAt && <><button type="button" className="garage-text-link" onClick={() => setEdit(item.id)}>Editează</button>
            <Link className="garage-text-link" href={scheduleService(vehicle, item.categoryId)}>Solicită service</Link>
            <Link className="garage-text-link" href={vehicleUrl(vehicle.id) + "#kilometraj"}>Actualizează valorile</Link>
            <button type="button" className="garage-text-link" onClick={() => setFeedback(saveReminder({ ...item, completedAt: todayInRomania() }) ? "Alerta a fost finalizată." : "Modificarea nu a putut fi salvată.")}>Marchează finalizat</button></>}
          <button type="button" className="garage-text-link" onClick={() => { if (removeReminder(item.id)) { if (edit === item.id) setEdit(""); setFeedback("Alerta a fost eliminată."); } else setFeedback("Alerta nu a putut fi eliminată."); }}>Elimină alerta</button>
        </div>
      </div>;
    })}
  </section>;
}

export function ServiceHistory({ data, selected }: { data: GarageData; selected: string }) {
  const [filters, setFilters] = useState({ vehicle: selected, from: "", to: "", category: "", location: "" });
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState("");
  const items = data.history.filter(item => (!filters.vehicle || item.vehicleId === filters.vehicle)
    && (!filters.from || item.completedAt >= filters.from) && (!filters.to || item.completedAt <= filters.to)
    && (!filters.category || item.categoryId === filters.category) && (!filters.location || item.locationId === filters.location))
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const vehicleId = textField(form, "vehicle");
    const title = textField(form, "title");
    if (!title || !data.vehicles.some(item => item.id === vehicleId)) { setFeedback("Alege vehiculul și introdu titlul."); return; }
    const mileage = textField(form, "mileage");
    const ok = saveServiceRecord({
      id: crypto.randomUUID(), vehicleId, title, categoryId: textField(form, "category") || "alta", completedAt: textField(form, "date"),
      mileageKm: mileage ? Number(mileage) : undefined, description: textField(form,"description"), source: "customer", isDemo: true,
    });
    setFeedback(ok ? "Intervenția a fost salvată în istoricul local." : "Intervenția nu a putut fi salvată.");
    if (ok) setAdding(false);
  }
  return <section className="site-panel garage-block">
    <GarageNote>Fișele atelierului sunt exemple. Intervențiile adăugate aici apar ca înregistrări personale.</GarageNote>
    <div className="garage-fields garage-form">
      <label>Vehicul<select value={filters.vehicle} onChange={event => setFilters({ ...filters, vehicle: event.target.value })}><VehicleOptions vehicles={data.vehicles} /></select></label>
      <label>Categorie service<select value={filters.category} onChange={event => setFilters({ ...filters, category: event.target.value })}><Categories empty="Toate categoriile" /></select></label>
      <label>Locație atelier<select value={filters.location} onChange={event => setFilters({ ...filters, location: event.target.value })}><Locations /></select></label>
      <label>De la data<input type="date" value={filters.from} max={filters.to || undefined} onChange={event => setFilters({ ...filters, from: event.target.value })} /></label>
      <label>Până la data<input type="date" value={filters.to} min={filters.from || undefined} onChange={event => setFilters({ ...filters, to: event.target.value })} /></label>
    </div>
    {data.vehicles.length > 0 && <div className="garage-actions"><button className="site-action site-action-primary" type="button" onClick={() => { setAdding(!adding); setFeedback(""); }}>{adding ? "Închide formularul" : "Înregistrează o intervenție"}</button></div>}
    {feedback && <p className="garage-note" role="status">{feedback}</p>}
    {adding && <form className="garage-form garage-edit" onSubmit={submit}>
      <h2>Intervenție înregistrată personal</h2>
      <div className="garage-fields">
        <label>Titlu<input required name="title" maxLength={90} /></label>
        <label>Vehicul<select name="vehicle" defaultValue={filters.vehicle} required><VehicleOptions vehicles={data.vehicles} empty="Alege vehiculul" /></select></label>
        <label>Categorie<select name="category"><Categories /></select></label>
        <label>Data intervenției<input type="date" name="date" required max={todayInRomania()} /></label>
        <label>Kilometraj la intervenție<input type="number" name="mileage" min="0" max="10000000" /></label>
        <label>Descriere orientativă<textarea name="description" rows={2} maxLength={400} /></label>
      </div><button className="site-action site-action-primary" type="submit">Salvează intervenția</button>
    </form>}
    {items.length ? items.map(item => {
      const vehicle = data.vehicles.find(vehicle => vehicle.id === item.vehicleId);
      const documents = data.documents.filter(document => document.recordId === item.id);
      return vehicle && <details className="garage-entry" key={item.id}><summary><HistoryLine item={item} vehicle={vehicle} /></summary>
        <div className="garage-history-details"><p>{item.source === "customer" ? "Înregistrare personală" : "Fișă atelier demonstrativă"} · {serviceTitle(item.categoryId)}{item.locationId && " · " + stores.find(store => store.slug === item.locationId)?.name}</p>
          {item.description && <p>{item.description}</p>}{item.mileageKm !== undefined && <p>Kilometraj la intervenție {formatGarageNumber.format(item.mileageKm)} km</p>}
          {documents.map(document => <Link className="garage-text-link" key={document.id} href={garageSection("documente", vehicle.id) + "#" + document.id}>{document.title}</Link>)}
        </div></details>;
    }) : <GarageEmpty>Nicio intervenție pentru filtrele selectate.</GarageEmpty>}
  </section>;
}

export function Documents({ data, selected }: { data: GarageData; selected: string }) {
  const [vehicle, setVehicle] = useState(selected);
  const [type, setType] = useState("");
  const items = data.documents.filter(item => (!vehicle || item.vehicleId === vehicle) && (!type || item.type === type));
  return <section className="site-panel garage-block"><GarageNote>Documentele afișează doar informații demonstrative, fără fișiere atașate.</GarageNote>
    <div className="garage-fields garage-form">
      <label>Vehicul<select value={vehicle} onChange={event => setVehicle(event.target.value)}><VehicleOptions vehicles={data.vehicles} /></select></label>
      <label>Tip document<select value={type} onChange={event => setType(event.target.value)}><option value="">Toate tipurile</option>{Object.entries(documentTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    {items.length ? <ul className="garage-document-list">{items.map(item => {
      const owner = data.vehicles.find(candidate => candidate.id === item.vehicleId);
      return <li className="garage-entry" id={item.id} key={item.id}><strong>{item.title}</strong><p>{documentTypes[item.type]} · {owner && vehicleName(owner)} · {formatGarageDate(item.date)}</p><small>Document demonstrativ · Fără valoare fiscală</small></li>;
    })}</ul> : <GarageEmpty>Niciun document pentru filtrele selectate.</GarageEmpty>}
  </section>;
}
