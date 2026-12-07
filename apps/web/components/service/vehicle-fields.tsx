"use client";

import { useId } from "react";
import { serviceVehicles } from "../../lib/service/config";
import { isServiceVehicle, type SavedVehicle, type VehicleSnapshot } from "../../lib/service/requests";
import { useGarageVehicles } from "./garage-store";

export type VehicleFieldsValue = Omit<VehicleSnapshot, "type"> & { type: VehicleSnapshot["type"] | "" };
export const emptyVehicle: VehicleFieldsValue = { type: "", manufacturer: "", model: "", year: "", version: "" };
export const vehicleLabel = (item: VehicleSnapshot) => [item.manufacturer, item.model, item.year].filter(Boolean).join(" ");

export function VehicleOptions() {
  return <><option value="">Alege vehiculul</option>{serviceVehicles.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</>;
}

export function VehicleFields({ value, onChange, selectedGarage, onGarage }: {
  value: VehicleFieldsValue;
  onChange: (vehicle: VehicleFieldsValue) => void;
  selectedGarage?: string;
  onGarage?: (id: string, vehicle?: SavedVehicle) => void;
}) {
  const id = useId();
  const saved = useGarageVehicles();
  return <>
    {onGarage && saved.length > 0 && (
      <div className="svc-field svc-field-full">
        <label htmlFor={id + "-garage"}>Vehicul din My Garage</label>
        <select id={id + "-garage"} value={selectedGarage ?? ""} onChange={event => {
          const id = event.target.value;
          onGarage(id, saved.find(item => item.id === id));
        }}>
          <option value="">Introdu datele manual</option>
          {saved.map(item => <option key={item.id} value={item.id}>{vehicleLabel(item)}</option>)}
        </select>
      </div>
    )}
    <div className="svc-field">
      <label htmlFor={id + "-vehicle"}>Tip vehicul</label>
      <select id={id + "-vehicle"} name="vehicul" required value={value.type} onChange={event => {
        const type = event.target.value;
        onChange({ ...value, type: isServiceVehicle(type) ? type : "" });
      }}><VehicleOptions /></select>
    </div>
    {([
      ["manufacturer", "Producător", true], ["model", "Model", true], ["year", "An fabricație", false], ["version", "Versiune", false],
    ] as const).map(([field, label, required]) => (
      <div className="svc-field" key={field}>
        <label htmlFor={id + "-" + field}>{label}{required ? "" : " (opțional)"}</label>
        <input id={id + "-" + field} name={field} required={required} maxLength={field === "year" ? 4 : 90}
          inputMode={field === "year" ? "numeric" : undefined} pattern={field === "year" ? "[0-9]{4}" : undefined}
          value={value[field] ?? ""} onChange={event => onChange({ ...value, [field]: event.target.value })} />
      </div>
    ))}
  </>;
}

export function vehicleSnapshot(value: VehicleFieldsValue): VehicleSnapshot | undefined {
  const manufacturer = value.manufacturer.trim();
  const model = value.model.trim();
  if (!value.type || !manufacturer || !model) return;
  return { type: value.type, manufacturer, model, year: value.year || undefined, version: value.version?.trim() || undefined, engine: value.engine?.trim() || undefined };
}
