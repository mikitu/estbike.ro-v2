import { Package as BoxIcon, Bell, Bike, CalendarDays, ClipboardList, FileText, Gift, Heart, LayoutDashboard, ShieldCheck, UserRound, Wrench, ChevronRight, ArrowRight, Plus } from "lucide-react";
import { savedKitsPath } from "../../lib/kit/config";
import Link from "next/link";
import { shopAccount } from "../../lib/home";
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
export const garageSection = (section: string, id?: string) => garageBase + "/" + section + (id ? "?vehicul=" + encodeURIComponent(id) : "");
export const scheduleService = (vehicle?: SavedVehicle, category?: string) => serviceHref("programare", { garaj: vehicle?.id, vehicul: vehicle?.type, serviciu: category });
export const garageNav = [
  ["", "My Garage", LayoutDashboard], ["vehicule", "Vehiculele mele", Bike], ["programari", "Programări service", CalendarDays],
  ["mentenanta", "Mentenanță & alerte", Bell], ["istoric-service", "Istoric service", ClipboardList], ["documente", "Documente", FileText],
  ["compatibilitate", "Compatibilitate", ShieldCheck], ["oferte", "Oferte personalizate", Gift],
] as const;

function GarageLinks({ section, label }: { section: string; label: string }) {
  return <nav aria-label={label}>
    {garageNav.map(([slug, text, Icon]) => <Link key={slug} href={slug ? garageSection(slug) : garageBase} aria-current={slug === section ? "page" : undefined}><Icon aria-hidden="true" />{text}</Link>)}
    <Link href="/favorite"><Heart aria-hidden="true" />Favorite</Link>
    <Link href={savedKitsPath}><BoxIcon aria-hidden="true" />Kit-urile mele</Link>
    <a href={shopAccount}><UserRound aria-hidden="true" />Setări cont</a>
  </nav>;
}

export function GarageNav({ section = "" }: { section?: string }) {
  return <aside className="garage-sidebar garage-panel">
    <div className="garage-profile"><span><UserRound aria-hidden="true" /></span><div><span className="garage-greeting">Salut, </span><strong>Andrei!</strong><Link href="/adventure-club">Membru Adventure Club</Link><small>Profil demonstrativ</small></div></div>
    <GarageLinks section={section} label="Navigație My Garage" />
    <details className="garage-mobile-menu"><summary>Navigație My Garage</summary><GarageLinks section={section} label="Secțiuni My Garage" /></details>
  </aside>;
}

export function GarageHeading({ title, href, label, add }: { title: string; href?: string; label?: string; add?: boolean }) {
  return <div className="garage-heading"><h2>{title}</h2>{href && <Link href={href} className={add ? "garage-button" : "garage-text-link"}>{add && <Plus aria-hidden="true" />}{label}{!add && <ArrowRight aria-hidden="true" />}</Link>}</div>;
}

export function GarageNote({ children }: { children?: React.ReactNode }) {
  return <p className="garage-note">{children ?? "Mod demonstrativ. Datele sunt păstrate în acest browser."}</p>;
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
