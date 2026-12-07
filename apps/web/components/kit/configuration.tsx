"use client";

import { ArrowRight, Bike, ChartNoAxesColumnIncreasing, Coins, Mountain, RotateCcw, Ruler, Sparkles, Sun } from "lucide-react";
import { useState, type ReactNode } from "react";
import { universes } from "../../lib/adventure";
import { getVehicleUniverse, vehicleName } from "../../lib/garage/helpers";
import { activities, budgetRanges, kitExperience, kitSeasons, sizeLabels, validUniverse, type KitSeason, type Experience, type SizeType } from "../../lib/kit/config";
import { candidatesFor, kitSlots } from "../../lib/kit/recommend";
import { defaultConfig, limitBudget, minBudget, type KitConfig } from "../../lib/kit/state";
import { serviceVehicles } from "../../lib/service/config";
import { isServiceVehicle, type SavedVehicle, type VehicleSnapshot } from "../../lib/service/requests";
import { fictionalVehicles } from "../../lib/shop/catalogue-data";
import { formatMoney } from "../../lib/shop/types";

type Props = {
  value: KitConfig; vehicles: readonly SavedVehicle[]; manualVehicle?: VehicleSnapshot; publicVehicle?: VehicleSnapshot;
  onChange: (value: KitConfig) => void; onManual: (value?: VehicleSnapshot) => void;
  onGenerate: () => void; onReset: () => void;
};
function Field({ icon, children, name }: { icon: ReactNode; children: ReactNode; name: string }) {
  return <label className="kit-field"><span aria-hidden="true" className="kit-field-icon">{icon}</span><span className="kit-field-frame"><span>{name}</span>{children}</span></label>;
}

export function KitConfiguration({ value, vehicles, manualVehicle, publicVehicle, onChange, onManual, onGenerate, onReset }: Props) {
  const range = budgetRanges[value.universe];
  const options = activities[value.universe];
  const compatibleVehicles = vehicles.filter(vehicle => getVehicleUniverse(vehicle));
  const [budgetDraft,setBudgetDraft] = useState<string>();
  const [vehicleMode,setVehicleMode] = useState<"saved"|"catalogue"|"manual">("saved");
  const [year,setYear] = useState(manualVehicle?.year ?? "");
  const [manufacturer,setManufacturer] = useState(manualVehicle?.manufacturer ?? "");
  const [model,setModel] = useState(manualVehicle?.model ?? "");
  const [version,setVersion] = useState(manualVehicle?.version ?? "");
  const [engine,setEngine] = useState(manualVehicle?.engine ?? "");
  const [vehicleType,setVehicleType] = useState<VehicleSnapshot["type"] | "">(manualVehicle?.type ?? "");
  const current = vehicles.find(vehicle => vehicle.id === value.vehicleId);
  const availableSizes = (key: SizeType) => {
    const slots = kitSlots(value).filter(slot => slot.size === key);
    return [...new Set(slots.flatMap(slot => candidatesFor(slot,{ ...value,sizes:{} }).flatMap(item => item.variants.flatMap(variant => variant.size ? [variant.size] : []))))];
  };

  function changeUniverse(next: KitConfig["universe"]) {
    const existing = vehicles.find(vehicle => vehicle.id === value.vehicleId && getVehicleUniverse(vehicle) === next);
    onChange({ ...defaultConfig(next), experience:value.experience, mode:value.mode, vehicleId:existing?.id });
    onManual(undefined);
    setBudgetDraft(undefined);
    setVehicleMode("saved");
  }

  return <form className="kit-config kit-panel" onSubmit={event => { event.preventDefault(); onGenerate(); }}>
    <h2 className="kit-title">Configurează kit-ul</h2>
    <Field name="Univers" icon={<Bike />}><select aria-label="Univers" value={value.universe} onChange={event => { if (validUniverse(event.target.value)) changeUniverse(event.target.value); }}>{universes.map(item => <option value={item.slug} key={item.slug}>{item.name}</option>)}</select></Field>
    <Field name="Activitate" icon={<Mountain />}><select aria-label="Activitate" value={value.activity} onChange={event => onChange({...value,activity:event.target.value})}>{options.map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></Field>
    <Field name="Sezon" icon={<Sun />}><select aria-label="Sezon" value={value.season} onChange={event => onChange({...value,season:event.target.value as KitSeason})}>{kitSeasons.map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></Field>
    <Field name="Experiență" icon={<ChartNoAxesColumnIncreasing />}><select aria-label="Experiență" value={value.experience} onChange={event => onChange({...value,experience:event.target.value as Experience})}>{kitExperience.map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></Field>
    <div className="kit-budget">
      <Field name="Buget (lei)" icon={<Coins />}><input aria-label="Buget (lei)" type="number" min={minBudget/100} max={limitBudget/100} step="1" value={budgetDraft ?? value.budget/100} onChange={event => {
        const text = event.target.value;
        setBudgetDraft(text);
        const amount = Number(text) * 100;
        if (Number.isSafeInteger(amount) && amount >= minBudget && amount <= limitBudget) onChange({...value,budget:amount});
      }} onBlur={() => setBudgetDraft(undefined)} /></Field>
      <input className="kit-slider" aria-label="Ajustează bugetul" type="range" min={range.min} max={range.max} step="100" value={Math.min(range.max,Math.max(range.min,value.budget/100))} onChange={event => { setBudgetDraft(undefined); onChange({...value,budget:Number(event.target.value)*100}); }} />
      <div className="kit-range-endpoints"><span>{formatMoney(range.min*100)}</span><span>{formatMoney(range.max*100)}</span></div>
      <label className="kit-inline-select">Tip buget<select aria-label="Tip buget" value={value.mode} onChange={event => onChange({...value,mode:event.target.value === "strict" ? "strict" : "target"})}><option value="target">Țintă aproximativă</option><option value="strict">Maxim strict</option></select></label>
    </div>
    <Field name="Vehicul (opțional)" icon={<Bike />}><select aria-label="Vehicul (opțional)" value={value.vehicleId ?? ""} onChange={event => {
      const vehicle = compatibleVehicles.find(item => item.id === event.target.value);
      const universe = getVehicleUniverse(vehicle);
      onManual(undefined);
      setVehicleMode("saved");
      onChange({...value,...(universe && universe !== value.universe ? defaultConfig(universe) : {}),vehicleId:vehicle?.id,definitionId:undefined});
    }}><option value="">Fără vehicul din My Garage</option>{compatibleVehicles.map(item => <option key={item.id} value={item.id}>{vehicleName(item)}</option>)}</select></Field>
    <details className="kit-expander"><summary>{current ? (current.year ? "("+current.year+") — din My Garage" : "Din My Garage") : manualVehicle ? vehicleName(manualVehicle) : publicVehicle ? vehicleName(publicVehicle)+" · Showroom" : "Caută sau introdu un vehicul"}</summary>
      <label>Sursă vehicul<select value={vehicleMode} onChange={event => setVehicleMode(event.target.value as typeof vehicleMode)}><option value="saved">My Garage</option><option value="catalogue">Catalog demonstrativ</option><option value="manual">Introdu manual</option></select></label>
      {vehicleMode === "catalogue" && <label>Model din catalog<input type="search" list="kit-vehicle-models" onChange={event => {
        const option = fictionalVehicles[value.universe].flatMap(group => group.models.map(model => ({ type:group.type,manufacturer:group.make,model }))).find(item => vehicleName(item) === event.target.value);
        if (option) { onChange({...value,vehicleId:undefined}); onManual(option); }
      }} /><datalist id="kit-vehicle-models">{fictionalVehicles[value.universe].flatMap(item => item.models.map(model => <option key={item.make+model} value={item.make+" "+model} />))}</datalist></label>}
      {vehicleMode === "manual" && <div className="kit-vehicle-fields">
        <label>Tip vehicul<select value={vehicleType} onChange={event => setVehicleType(isServiceVehicle(event.target.value) ? event.target.value : "")}><option value="">Alege tipul</option>{serviceVehicles.filter(item => item.universe === value.universe).map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Producător<input maxLength={60} value={manufacturer} onChange={event=>setManufacturer(event.target.value)} /></label>
        <label>Model<input maxLength={60} value={model} onChange={event=>setModel(event.target.value)} /></label>
        <label>An<input inputMode="numeric" maxLength={4} value={year} onChange={event=>setYear(event.target.value)} /></label>
        <label>Versiune<input maxLength={60} value={version} onChange={event=>setVersion(event.target.value)} /></label>
        <label>Motor / platformă<input maxLength={60} value={engine} onChange={event=>setEngine(event.target.value)} /></label>
        <button type="button" className="kit-button outline" disabled={!vehicleType||!manufacturer.trim()||!model.trim()||(Boolean(year)&&!/^\d{4}$/.test(year))}
          onClick={()=>{ if (!vehicleType) return; onChange({...value,vehicleId:undefined}); onManual({type:vehicleType,manufacturer:manufacturer.trim(),model:model.trim(),year,version,engine}); }}>Folosește vehiculul</button>
      </div>}
      {publicVehicle && <button className="kit-text" type="button" onClick={()=>onChange({...value,definitionId:undefined})}>Elimină vehiculul din showroom</button>}
      {manualVehicle && <button className="kit-text" type="button" onClick={()=>onManual(undefined)}>Elimină vehiculul introdus</button>}
    </details>
    <details className="kit-expander kit-sizes"><summary><Ruler aria-hidden="true" />Mărimi echipament</summary>
      {Object.entries(sizeLabels).map(([key,label]) => { const sizeKey = key as SizeType; const sizes=availableSizes(sizeKey);
        return <label key={key}>{label}<select value={value.sizes[sizeKey] ?? ""} onChange={event => onChange({...value,sizes:{...value.sizes,[sizeKey]:event.target.value||undefined}})}><option value="">Aleg mai târziu</option>{[...new Set([...sizes,...(value.sizes[sizeKey] ? [value.sizes[sizeKey]] : [])])].map(size => <option key={size} value={size}>{size}</option>)}</select></label>; })}
      <small>Verifică ghidurile de mărimi de pe paginile produselor.</small>
    </details>
    <button type="submit" className="kit-button primary"><Sparkles aria-hidden="true" />Generează kit-ul<ArrowRight aria-hidden="true" /></button>
    <button type="button" className="kit-button outline" onClick={()=>{ setBudgetDraft(undefined);setVehicleMode("saved");onReset(); }}><RotateCcw aria-hidden="true" />Resetează configurația</button>
  </form>;
}
