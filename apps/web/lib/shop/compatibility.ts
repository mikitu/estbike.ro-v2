import type { VehicleSnapshot } from "../service/requests";
import { normalizeSearch, type Compatibility } from "./types";

const normalize = (value?: string) => normalizeSearch(value?.trim() ?? "");

export function evaluateCompatibility(vehicle: VehicleSnapshot | undefined, records: readonly Compatibility[], specialist: boolean) {
  const candidates = vehicle ? records.filter(item =>
    item.vehicleType === vehicle.type && normalize(item.manufacturer) === normalize(vehicle.manufacturer)
    && normalize(item.model) === normalize(vehicle.model)
    && (!vehicle.year || String(item.year) === vehicle.year)
  ) : [];
  const verified = candidates.find(item => !item.isFictional && String(item.year) === vehicle?.year
    && normalize(item.version) === normalize(vehicle.version)
    && (!item.platform || normalize(item.platform) === normalize(vehicle.engine)));
  if (verified && !verified.isFictional && verified.outcome === "incompatible") return { status: "incompatible", label: "Incompatibil cu vehiculul selectat", verified: undefined };
  if (verified && !verified.isFictional) return { status: "verified", label: "Compatibilitate verificată", verified };
  if (specialist) return { status: "review", label: "Necesită verificare", verified: undefined };
  if (candidates.length) return { status: "potential", label: "Potrivire potențială", verified: undefined };
  return { status: "unknown", label: "Compatibilitate necunoscută", verified: undefined };
}
