"use client";

import { useSyncExternalStore } from "react";
import { accountListsSnapshot, changeAccountLists, useAccountLists } from "../../lib/account-lists";
import type { UniverseId } from "../../lib/adventure";
import { demoGarage, type GarageAppointment, type GarageData, type Reminder, type ServiceRecord } from "../../lib/garage/data";
import { isServiceVehicle, type SavedVehicle } from "../../lib/service/requests";

const key = "estbike.garage.v2";
const previousKey = "estbike.garage.vehicles.v1";
const changed = "estbike-garage-change";
const emptyGarage: GarageData = { vehicles: [], appointments: [], reminders: [], history: [], documents: [] };
const initial = JSON.stringify(demoGarage);
const empty = JSON.stringify(emptyGarage);

function validVehicle(item: SavedVehicle) {
  return item && typeof item.id === "string" && isServiceVehicle(item.type)
    && typeof item.manufacturer === "string" && typeof item.model === "string";
}

function readBrowserGarage() {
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
function read() {
  const account = accountListsSnapshot();
  if (account.status === "guest") return readBrowserGarage();
  if (!account.lists) return empty;
  try {
    return localStorage.getItem(key + "." + account.lists.accountId) ?? empty;
  } catch { return empty; }
}
function parse(value: string, fallback = emptyGarage): GarageData {
  try {
    const state = JSON.parse(value) as GarageData;
    if (Object.keys(demoGarage).every(field => Array.isArray(state[field as keyof GarageData]))) return state;
  } catch { /* Use the initial preview if storage is unreadable. */ }
  return fallback;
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
    const account = accountListsSnapshot();
    if (!account.lists && account.status !== "guest") return false;
    const storageKey = account.lists ? key + "." + account.lists.accountId : key;
    const next = change(parse(read()));
    localStorage.setItem(storageKey, JSON.stringify(next));
    window.dispatchEvent(new Event(changed));
    return true;
  } catch { return false; }
}

export function browserGarageVehicles() {
  return parse(readBrowserGarage()).vehicles.filter(item => validVehicle(item) && !item.isDemo);
}

export function useGarageData() {
  const account = useAccountLists();
  const local = parse(useSyncExternalStore(subscribe, read, () => empty));
  if (!account.lists) return local;
  const vehicles = account.lists.vehicles;
  const ids = new Set(vehicles.map(vehicle => vehicle.id));
  return {
    ...local, vehicles,
    appointments: local.appointments.filter(item => !item.vehicleId || ids.has(item.vehicleId)),
    reminders: local.reminders.filter(item => ids.has(item.vehicleId)),
    history: local.history.filter(item => ids.has(item.vehicleId)),
    documents: local.documents.filter(item => ids.has(item.vehicleId)),
  };
}
export function useGarageVehicles() { return useGarageData().vehicles; }

export function saveGarageVehicle(vehicle: Omit<SavedVehicle, "id">, existingId?: string) {
  const id = existingId ?? crypto.randomUUID();
  const updatedAt = new Date().toISOString();
  const account = accountListsSnapshot();
  if (account.lists) {
    const previous = account.lists.vehicles.find(item => item.id === existingId);
    if (existingId && !previous) return;
    const item = { ...previous, ...vehicle, id, status: vehicle.status ?? previous?.status ?? "active", updatedAt,
      createdAt: previous?.createdAt ?? updatedAt };
    return changeAccountLists([{ kind: "vehicle", item }]) ? id : undefined;
  }
  const saved = update(state => ({
    ...state,
    vehicles: existingId
      ? state.vehicles.map(item => item.id === id ? { ...item, ...vehicle, id, updatedAt } : item)
      : [...state.vehicles, { ...vehicle, id, status: "active", createdAt: updatedAt, updatedAt }],
  }));
  return saved ? id : undefined;
}
export function removeGarageVehicle(id: string) {
  if (accountListsSnapshot().lists) return changeAccountLists([{ kind: "removeVehicle", id }]);
  return update(state => ({
    ...state,
    vehicles: state.vehicles.filter(item => item.id !== id),
    appointments: state.appointments.filter(item => item.vehicleId !== id),
    reminders: state.reminders.filter(item => item.vehicleId !== id),
    history: state.history.filter(item => item.vehicleId !== id),
    documents: state.documents.filter(item => item.vehicleId !== id),
  }));
}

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
export const resetGarageDemo = () => accountListsSnapshot().status === "guest" && update(() => demoGarage);

export const saveGaragePreference = (preferredUniverse?: UniverseId) => update(state => ({ ...state, preferredUniverse }));
