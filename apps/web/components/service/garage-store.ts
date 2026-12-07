"use client";

import { useSyncExternalStore } from "react";
import type { UniverseId } from "../../lib/adventure";
import { demoGarage, type GarageAppointment, type GarageData, type Reminder, type ServiceRecord } from "../../lib/garage/data";
import { isServiceVehicle, type SavedVehicle } from "../../lib/service/requests";

const key = "estbike.garage.v2";
const previousKey = "estbike.garage.vehicles.v1";
const changed = "estbike-garage-change";
const initial = JSON.stringify(demoGarage);

function validVehicle(item: SavedVehicle) {
  return item && typeof item.id === "string" && isServiceVehicle(item.type)
    && typeof item.manufacturer === "string" && typeof item.model === "string";
}

function read() {
  try {
    const current = localStorage.getItem(key);
    if (current) return current;
    const previous = localStorage.getItem(previousKey);
    if (previous === null) return initial;
    const vehicles = JSON.parse(previous);
    if (!Array.isArray(vehicles)) return initial;
    return JSON.stringify({ vehicles: vehicles.filter(validVehicle), appointments: [], reminders: [], history: [], documents: [] });
  } catch { return initial; }
}
function parse(value: string): GarageData {
  try {
    const state = JSON.parse(value) as GarageData;
    if (Object.keys(demoGarage).every(field => Array.isArray(state[field as keyof GarageData]))) return state;
  } catch { /* Use the initial preview if storage is unreadable. */ }
  return demoGarage;
}
function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("storage", listener);
  };
}
function update(change: (state: GarageData) => GarageData) {
  try {
    localStorage.setItem(key, JSON.stringify(change(parse(read()))));
    window.dispatchEvent(new Event(changed));
    return true;
  } catch { return false; }
}

export function useGarageData() { return parse(useSyncExternalStore(subscribe, read, () => initial)); }
export function useGarageVehicles() { return useGarageData().vehicles; }

export function saveGarageVehicle(vehicle: Omit<SavedVehicle, "id">, existingId?: string) {
  const id = existingId ?? crypto.randomUUID();
  const updatedAt = new Date().toISOString();
  const saved = update(state => ({
    ...state,
    vehicles: existingId
      ? state.vehicles.map(item => item.id === id ? { ...item, ...vehicle, id, updatedAt } : item)
      : [...state.vehicles, { ...vehicle, id, status: "active", createdAt: updatedAt, updatedAt }],
  }));
  return saved ? id : undefined;
}
export const removeGarageVehicle = (id: string) => update(state => ({
  ...state,
  vehicles: state.vehicles.filter(item => item.id !== id),
  appointments: state.appointments.filter(item => item.vehicleId !== id),
  reminders: state.reminders.filter(item => item.vehicleId !== id),
  history: state.history.filter(item => item.vehicleId !== id),
  documents: state.documents.filter(item => item.vehicleId !== id),
}));

export const saveGarageAppointment = (appointment: Omit<GarageAppointment, "id" | "createdAt" | "updatedAt" | "isDemo">) => {
  const now = new Date().toISOString();
  return update(state => ({
    ...state, appointments: [{ ...appointment, id: crypto.randomUUID(), createdAt: now, updatedAt: now, isDemo: true }, ...state.appointments],
  }));
};
export const cancelGarageAppointment = (id: string) => update(state => ({
  ...state, appointments: state.appointments.map(item => item.id === id
    ? { ...item, status: "cancelled", updatedAt: new Date().toISOString() } : item),
}));
export const saveReminder = (reminder: Reminder) => update(state => ({
  ...state, reminders: state.reminders.some(item => item.id === reminder.id)
    ? state.reminders.map(item => item.id === reminder.id ? reminder : item)
    : [reminder, ...state.reminders],
}));
export const removeReminder = (id: string) => update(state => ({
  ...state, reminders: state.reminders.filter(item => item.id !== id),
}));
export const saveServiceRecord = (record: ServiceRecord) => update(state => ({
  ...state, history: [record, ...state.history],
}));
export const resetGarageDemo = () => update(() => demoGarage);

export const saveGaragePreference = (preferredUniverse?: UniverseId) => update(state => ({ ...state, preferredUniverse }));
