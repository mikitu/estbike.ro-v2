"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bike, CarFront, Ship, Snowflake, Waves } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { vehicleRepository } from "../../lib/vehicles/data";
import { normalizeSearch } from "../../lib/shop/types";
import { vehicleBrandPath, vehicleLink } from "../../lib/vehicles/config";
import { kitHref } from "../../lib/kit/config";
import { serviceHref, serviceVehicles } from "../../lib/service/config";
import { todayInRomania, type SavedVehicle } from "../../lib/service/requests";
import { formatGarageNumber, getVehicleUniverse, vehicleName, vehiclePhoto } from "../../lib/garage/helpers";
import { removeGarageVehicle, saveGarageVehicle } from "../service/garage-store";
import { Photo } from "../visuals";
import { GarageNote, garageAdd, garageSection, scheduleService, vehicleUrl } from "./shared";

export type VehicleSuggestion = { type: string; make: string; models: readonly string[] };
type FormState = Partial<Omit<SavedVehicle, "id">> & { registration?: string };
const steps = ["Tipul vehiculului", "Identificare", "Detalii opționale", "Confirmare"];
type TextField = "manufacturer" | "model" | "year" | "version" | "engine" | "nickname" | "purchaseDate" | "lastServiceDate" | "registration";

export function VehicleWizard({ vehicle, suggestions }: { vehicle?: SavedVehicle; suggestions: readonly VehicleSuggestion[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [state, setState] = useState<FormState>(vehicle ?? {});
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [imageError, setImageError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const catalogue = suggestions.filter(item => item.type === state.type);
  const models = catalogue.filter(item => item.make.toLowerCase() === state.manufacturer?.toLowerCase()).flatMap(item => item.models);
  const setText = (field: TextField, value: string) => setState(previous => ({ ...previous, [field]: value }));
  const type = serviceVehicles.find(item => item.value === state.type);
  const canUseHours = state.type !== "bicicletă" && state.type !== "e-bike";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (step === 0 && !state.type) return setError("Alege tipul de vehicul.");
    if (step === 1) {
      if (!state.manufacturer?.trim() || !state.model?.trim()) return setError("Completează producătorul și modelul.");
      if (state.year && (!/^\d{4}$/.test(state.year) || Number(state.year) < 1880 || Number(state.year) > Number(todayInRomania().slice(0, 4)) + 1)) return setError("Introdu un an de fabricație valid.");
    }
    if (step < steps.length - 1) { setStep(step + 1); return; }
    if (!state.type || !state.manufacturer?.trim() || !state.model?.trim()) return setError("Completează identificarea vehiculului.");
    const definition = vehicleRepository.definitions().find(item=>item.type===state.type&&
      normalizeSearch(item.manufacturer)===normalizeSearch(state.manufacturer?.trim()??"")&&normalizeSearch(item.model)===normalizeSearch(state.model?.trim()??"")&&(!state.year||state.year===item.year));
    const id = saveGarageVehicle({
      type: state.type, manufacturer: state.manufacturer.trim(), model: state.model.trim(), year: state.year || undefined,
      version: state.version?.trim() || undefined, engine: state.engine?.trim() || undefined, nickname: state.nickname?.trim() || undefined,
      purchaseDate: state.purchaseDate || undefined, lastServiceDate: state.lastServiceDate || undefined, mileageKm: state.mileageKm,
      engineHours: canUseHours ? state.engineHours : undefined, status: state.status,
      definitionId: definition?.id, image: definition?.image ?? (state.type === vehicle?.type ? vehicle?.image : undefined),
    }, vehicle?.id);
    if (!id) return setError("Browserul nu a permis salvarea. Verifică setările de stocare și încearcă din nou.");
    router.push(vehicleUrl(id) + (vehicle ? "?mesaj=editat" : "?mesaj=adaugat"));
  }

  function field(name: TextField, label: string, options?: { required?: boolean; type?: string; list?: string; maxlength?: number }) {
    return <label>{label}<input name={name} value={state[name] ?? ""} onChange={event => setText(name, event.target.value)}
      required={options?.required} type={options?.type ?? "text"} list={options?.list} maxLength={options?.maxlength ?? 90}
      inputMode={name === "year" ? "numeric" : undefined} max={options?.type === "date" ? todayInRomania() : undefined} /></label>;
  }

  return <form className="garage-panel garage-block garage-form" onSubmit={submit} autoComplete="off">
    <ol className="garage-steps" aria-label="Pașii formularului">{steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined}><span>{index + 1}</span>{label}</li>)}</ol>
    <h2 key={steps[step]} tabIndex={-1} ref={node => { if (step > 0) node?.focus(); }}>{steps[step]}</h2>
    {step === 0 && <fieldset className="garage-type-grid"><legend className="sr-only">Tipul vehiculului</legend>
      {serviceVehicles.map(option => { const Icon = option.universe === "marine" ? option.value === "jet ski" ? Waves : Ship : option.universe === "snow" ? Snowflake : option.universe === "atv-ssv" || !option.universe ? CarFront : Bike;
        return <label key={option.value}><input type="radio" name="vehicleType" checked={state.type === option.value} onChange={() => setState(old => old.type === option.value ? old : { ...old, type: option.value, manufacturer: "", model: "", year: "", version: "", engine: "" })} /><Icon aria-hidden="true" />{option.label}</label>;
      })}
    </fieldset>}
    {step === 1 && <>
      <p className="garage-note">Folosește sugestiile de test sau scrie producătorul și modelul manual.</p>
      <div className="garage-fields">
        {field("manufacturer", "Producător", { required: true, list: "garage-makes" })}<datalist id="garage-makes">{[...new Set(catalogue.map(item => item.make))].map(make => <option key={make} value={make} />)}</datalist>
        {field("model", "Model", { required: true, list: "garage-models" })}<datalist id="garage-models">{[...new Set(models)].map(model => <option key={model} value={model} />)}</datalist>
        {field("year", "An fabricație (opțional)", { maxlength: 4 })}
        {field("version", "Versiune (opțional)")}
        {canUseHours && field("engine", "Motor sau platformă (opțional)")}
      </div>
    </>}
    {step === 2 && <>
      <div className="garage-fields">
        {field("nickname", "Poreclă (opțional)")}
        <label>Kilometraj (km)<input name="mileageKm" type="number" min="0" max="10000000" value={state.mileageKm ?? ""} onChange={event => setState({ ...state, mileageKm: event.target.value === "" ? undefined : event.target.valueAsNumber })} /></label>
        {canUseHours && <label>Ore motor<input name="engineHours" type="number" min="0" max="1000000" step=".1" value={state.engineHours ?? ""} onChange={event => setState({ ...state, engineHours: event.target.value === "" ? undefined : event.target.valueAsNumber })} /></label>}
        {field("registration", "Număr de înmatriculare de test", { maxlength: 24 })}
        {field("purchaseDate", "Data cumpărării", { type: "date" })}
        {field("lastServiceDate", "Data ultimului service", { type: "date" })}
        {vehicle && <label>Stare<select value={state.status ?? "active"} onChange={event => setState({ ...state, status: event.target.value === "inactive" ? "inactive" : "active" })}><option value="active">Activ</option><option value="inactive">Inactiv</option></select></label>}
        <label>Fotografie de test<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
          const file = event.target.files?.[0];
          setImageError(""); setPreview("");
          if (!file) return;
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024 || !file.size) {
            event.target.value = ""; setImageError("Alege o imagine JPG, PNG sau WebP de maximum 5 MB."); return;
          }
          setPreview(URL.createObjectURL(file));
        }} /></label>
      </div>
      <GarageNote>Folosește date de test. Fotografia și numărul de înmatriculare apar doar în previzualizare.</GarageNote>
    </>}
    {imageError && step >= 2 && <p role="alert">{imageError}</p>}
    {step >= 2 && preview && <Image className="garage-preview" unoptimized src={preview} alt="Fotografia vehiculului în previzualizare locală" height={140} width={240} onError={() => { setPreview(""); setImageError("Imaginea nu poate fi afișată."); }} />}
    {step === 3 && <dl className="garage-facts">
      <div><dt>Vehicul</dt><dd>{state.manufacturer} {state.model}</dd></div><div><dt>Tip</dt><dd>{type?.label}</dd></div>
      {([
        ["An fabricație", state.year], ["Versiune", state.version], ["Motor / platformă", state.engine], ["Poreclă", state.nickname],
        ["Kilometraj", state.mileageKm === undefined ? undefined : state.mileageKm + " km"], ["Ore motor", state.engineHours === undefined ? undefined : state.engineHours + " h"],
        ["Înmatriculare de test", state.registration], ["Data cumpărării", state.purchaseDate], ["Ultimul service", state.lastServiceDate],
      ] as const).map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
    {error && <p className="garage-error" role="alert">{error}</p>}
    <div className="garage-actions">{step > 0 ? <button type="button" className="garage-button outline" onClick={() => { setStep(step - 1); setError(""); }}>Înapoi</button> : <Link className="garage-button outline" href={garageSection("vehicule")}>Renunță</Link>}
      <button className="garage-button" type="submit">{step < 3 ? "Continuă" : vehicle ? "Salvează modificările" : "Adaugă în My Garage"}</button></div>
  </form>;
}

export function VehicleOverview({ vehicle, message }: { vehicle: SavedVehicle; message?: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [feedback, setFeedback] = useState("");
  const type = serviceVehicles.find(item => item.value === vehicle.type);
  const universe = getVehicleUniverse(vehicle);
  const brand=vehicleRepository.brands().find(item=>normalizeSearch(item.name)===normalizeSearch(vehicle.manufacturer));
  const tabs = [["mentenanta","Mentenanță"],["istoric-service","Istoric service"],["programari","Programări"],["documente","Documente"],["compatibilitate","Accesorii compatibile"]];
  function updateReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => { const input = String(form.get(key) ?? "").trim(); return input ? Number(input) : undefined; };
    setFeedback(saveGarageVehicle({ ...vehicle, mileageKm: value("mileageKm"), engineHours: value("engineHours") }, vehicle.id) ? "Valorile au fost actualizate." : "Valorile nu au putut fi salvate.");
  }
  return <>
    {message && ["adaugat","editat"].includes(message) && <p className="garage-success" role="status">{message === "adaugat" ? "Vehiculul a fost adăugat în My Garage." : "Modificările au fost salvate."}</p>}
    <section className="garage-panel garage-detail">
      <div className="garage-detail-photo"><Photo file={vehiclePhoto(vehicle)} sizes="(max-width: 680px) 95vw, 46vw" /></div>
      <div className="garage-block"><h2>{vehicleName(vehicle)}</h2><p>{[type?.label, vehicle.year, vehicle.version].filter(Boolean).join(" · ")}</p>
        <dl className="garage-facts">
          {vehicle.nickname && <div><dt>Poreclă</dt><dd>{vehicle.nickname}</dd></div>}
          <div><dt>Stare</dt><dd>{vehicle.status === "inactive" ? "Inactiv" : "Activ"}{vehicle.isDemo && " · Exemplu"}</dd></div>
          {vehicle.mileageKm !== undefined && <div><dt>Kilometraj</dt><dd>{formatGarageNumber.format(vehicle.mileageKm)} km</dd></div>}
          {vehicle.engineHours !== undefined && <div><dt>Ore motor</dt><dd>{formatGarageNumber.format(vehicle.engineHours)} h</dd></div>}
        </dl>
        <div className="garage-actions"><Link className="garage-button" href={scheduleService(vehicle)}>Programează service</Link><Link className="garage-button outline" href={garageSection("compatibilitate", vehicle.id)}>Vezi produse compatibile</Link>
          <Link className="garage-button outline" href={kitHref({ vehicleId: vehicle.id, sursa: "my_garage" })}>Configurează echipamentul vehiculului</Link></div>
      </div>
    </section>
    <nav aria-label="Navigație vehicul" className="garage-tabs">
      <Link href={vehicleUrl(vehicle.id)} aria-current="page">Prezentare generală</Link>
      {tabs.map(([section,label]) => <Link href={garageSection(section, vehicle.id)} key={section}>{label}</Link>)}
      {brand&&<Link href={vehicleLink({univers:universe,sursa:"my_garage"},vehicleBrandPath(brand.slug))}>Explorează marca {brand.name}</Link>}
      <Link href={serviceHref("piese-consumabile", { univers: universe, garaj: vehicle.id })}>Piese & Consumabile</Link>
    </nav>
    <section className="garage-panel garage-block" id="kilometraj"><h2>Actualizează kilometrajul</h2>
      <form className="garage-form" onSubmit={updateReading}>
        <div className="garage-fields">
          <label>Kilometraj (km)<input name="mileageKm" type="number" min="0" max="10000000" defaultValue={vehicle.mileageKm} /></label>
          {!["bicicletă", "e-bike"].includes(vehicle.type) && <label>Ore motor<input name="engineHours" type="number" min="0" max="1000000" step=".1" defaultValue={vehicle.engineHours} /></label>}
        </div>
        <div className="garage-actions"><button type="submit" className="garage-button">Actualizează</button><Link className="garage-button outline" href={vehicleUrl(vehicle.id) + "/editare"}>Editează vehiculul</Link>
          <button type="button" className="garage-text-link" onClick={() => setConfirm(true)}>Elimină vehiculul</button></div>
      </form>
      {feedback && <p className="garage-note" role="status">{feedback}</p>}
      {confirm && <div className="garage-note" role="group" aria-label="Confirmă eliminarea vehiculului">
        <p>Elimini {vehicleName(vehicle)} și înregistrările locale asociate?</p>
        <div className="garage-actions"><button className="garage-button" type="button" onClick={() => {
          if (removeGarageVehicle(vehicle.id)) router.push(garageSection("vehicule"));
          else setFeedback("Vehiculul nu a putut fi eliminat.");
        }}>Confirmă eliminarea</button><button type="button" className="garage-button outline" onClick={() => setConfirm(false)}>Păstrează vehiculul</button></div>
      </div>}
    </section>
  </>;
}

export function LostVehicle() { return <GarageNote>Vehiculul nu este disponibil în acest browser. <Link href={garageSection("vehicule")}>Vezi vehiculele tale</Link> sau <Link href={garageAdd}>adaugă un vehicul</Link>.</GarageNote>; }
