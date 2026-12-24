import { CalendarDays, ClipboardList, Wrench, ChevronRight, ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { garageHref } from "../../lib/garage/navigation";
import { stores } from "../../lib/business";
import type { GarageAppointment, Reminder, ServiceRecord } from "../../lib/garage/data";
import { appointmentStatuses, formatGarageDate, reminderStatus, serviceTitle, vehicleName } from "../../lib/garage/helpers";
import type { SavedVehicle } from "../../lib/service/requests";
import { garagePath, serviceHref } from "../../lib/service/config";
import { Photo } from "../visuals";
import { vehiclePhoto, formatGarageNumber } from "../../lib/garage/helpers";

export const garageBase = garagePath;
export const garageAdd = garageBase + "/vehicule/adauga";
export const vehicleUrl = (id: string) => garageBase + "/vehicule/" + encodeURIComponent(id);
export const garageSection = garageHref;
export const scheduleService = (vehicle?: SavedVehicle, category?: string) => serviceHref("programare", { garaj: vehicle?.id, vehicul: vehicle?.type, serviciu: category });
export function GarageHeading({ title, href, label, add }: { title: string; href?: string; label?: string; add?: boolean }) {
  return <div className="garage-heading"><h2 className="site-section-title">{title}</h2>{href && <Link href={href} className={add ? "site-action" : "garage-text-link"}>{add && <Plus aria-hidden="true" />}{label}{!add && <ArrowRight aria-hidden="true" />}</Link>}</div>;
}

export function GarageNote({ children }: { children?: React.ReactNode }) {
  return <p className="garage-note">{children ?? "Garaj demonstrativ. Datele sunt păstrate în acest browser."}</p>;
}

export function GarageEmpty({ children }: { children: React.ReactNode }) { return <p className="garage-empty">{children}</p>; }

export function VehicleTile({ vehicle }: { vehicle: SavedVehicle }) {
  return <Link href={vehicleUrl(vehicle.id)} className="garage-vehicle">
    <Photo file={vehiclePhoto(vehicle)} sizes="(max-width: 680px) 95vw, 42vw" />
    <div className="garage-vehicle-info"><h3>{vehicleName(vehicle)}</h3><p>{[vehicle.year, vehicle.nickname ?? vehicle.type].filter(Boolean).join(" · ")}</p>
      <p>{vehicle.mileageKm !== undefined && formatGarageNumber.format(vehicle.mileageKm) + " km"}{vehicle.mileageKm !== undefined && vehicle.engineHours !== undefined && " · "}{vehicle.engineHours !== undefined && formatGarageNumber.format(vehicle.engineHours) + " h"}</p></div>
    <Status level={vehicle.status === "inactive" ? "neutral" : "done"}>{vehicle.status === "inactive" ? "Inactiv" : "Activ"}</Status>
    <span className="garage-card-arrow"><ChevronRight aria-hidden="true" /></span>
  </Link>;
}

export function Status({ children, level = "neutral" }: { children: React.ReactNode; level?: string }) {
  return <span className="garage-status" data-level={level}>{children}</span>;
}

export function AppointmentLine({ item, compact = false }: { item: GarageAppointment; compact?: boolean }) {
  return <div className="garage-line"><CalendarDays aria-hidden="true" /><div><strong>{item.id === "demo-appointment" ? "Revizie periodică" : serviceTitle(item.categoryId)}</strong><small>{vehicleName(item.vehicle)}</small>
    <small>{item.confirmedDate ? "Dată confirmată " + formatGarageDate(item.confirmedDate) : "Dată preferată " + formatGarageDate(item.preferredDate)}{!compact && item.workshopLocationId && " · " + (stores.find(store => store.slug === item.workshopLocationId)?.name ?? "")}</small></div>
    <Status level={item.status === "completed" || item.status === "confirmed" ? "done" : item.status === "cancelled" ? "neutral" : "soon"}>{appointmentStatuses[item.status]}</Status>
    {compact && <Link aria-label="Vezi programarea" href={garageSection("programari", item.vehicleId)}><ChevronRight aria-hidden="true" /></Link>}
  </div>;
}

export function ReminderLine({ item, vehicle }: { item: Reminder; vehicle: SavedVehicle }) {
  const status = reminderStatus(item, vehicle);
  return <div className="garage-line"><Wrench aria-hidden="true" /><div><strong>{item.title}</strong><small>{vehicleName(vehicle)} · {status.detail}</small></div><Status level={status.level}>{status.label}</Status></div>;
}

export function HistoryLine({ item, vehicle }: { item: ServiceRecord; vehicle: SavedVehicle }) {
  return <div className="garage-line"><ClipboardList aria-hidden="true" /><div><strong>{item.title}</strong><small>{vehicleName(vehicle)} · {formatGarageDate(item.completedAt)}</small></div><Status level="done">Finalizat</Status></div>;
}
