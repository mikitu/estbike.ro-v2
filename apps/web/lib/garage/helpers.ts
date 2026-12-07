import type { SavedVehicle, VehicleSnapshot } from "../service/requests";
import { todayInRomania } from "../service/requests";
import { serviceCategories, serviceVehicles } from "../service/config";
import type { Reminder } from "./data";

export const formatGarageNumber = new Intl.NumberFormat("ro-RO", { useGrouping: "always" });
export const formatGarageDate = (date: string) => new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date.slice(0, 10) + "T12:00:00Z"));
export const getVehicleUniverse = (vehicle?: VehicleSnapshot) => serviceVehicles.find(item => item.value === vehicle?.type)?.universe;
export const serviceTitle = (category: string) => serviceCategories.find(item => item.id === category)?.title ?? "Altă lucrare";
export const vehicleName = (vehicle: VehicleSnapshot) => vehicle.manufacturer + " " + vehicle.model;
export const vehiclePhoto = (vehicle: SavedVehicle) => vehicle.image ?? ({
  moto: "disciplines/moto-adventure.webp", velo: "disciplines/velo-mtb.webp", "atv-ssv": "universes/atv-ssv.webp",
  snow: "universes/snow.webp", marine: "disciplines/marine-jet-ski.webp",
}[getVehicleUniverse(vehicle) ?? "moto"]);
export const activeRequest = (status: string) => status !== "cancelled" && status !== "completed";
export const appointmentStatuses = {
  requested: "Solicitare trimisă", awaiting_confirmation: "În așteptare", confirmed: "Confirmată",
  in_progress: "În lucru", completed: "Finalizată", cancelled: "Anulată",
};

export function reminderStatus(reminder: Reminder, vehicle: SavedVehicle, today = todayInRomania()) {
  if (reminder.completedAt) return { label: "Finalizat", level: "done", detail: formatGarageDate(reminder.completedAt) };
  const dateBased = reminder.trigger === "date";
  const reading = reminder.trigger === "km" ? vehicle.mileageKm : vehicle.engineHours;
  if (!dateBased && reading === undefined) return { label: "Planificat", level: "neutral", detail: "Completează valoarea curentă" };
  const remaining = dateBased ? Math.round((Date.parse(String(reminder.due)) - Date.parse(today)) / 86400000) : Number(reminder.due) - reading!;
  const unit = dateBased ? Math.abs(remaining) === 1 ? "zi" : "zile" : reminder.trigger === "km" ? "km" : "h";
  const count = formatGarageNumber.format(Math.abs(remaining)) + " " + unit;
  if (remaining < 0) return { label: "Depășit", level: "late", detail: "Peste termen cu " + count };
  if (remaining === 0) return { label: "Scadent", level: "late", detail: "Termen atins" };
  const threshold = dateBased ? 14 : reminder.trigger === "km" ? 500 : 10;
  return { label: remaining <= threshold ? "În curând" : "Planificat", level: remaining <= threshold ? "soon" : "neutral", detail: "În " + count };
}
