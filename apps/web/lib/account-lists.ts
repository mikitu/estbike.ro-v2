"use client";

import { useSyncExternalStore } from "react";
import type { WebsiteListChanges, WebsiteSavedLists } from "../../../packages/api-client/server";
import { saveAccountLists } from "../app/cont/salvate/actions";

export type ListChange = WebsiteListChanges["changes"][number];
type State = {
  status: "loading" | "guest" | "account" | "unavailable";
  lists?: WebsiteSavedLists;
  pending: boolean;
  error?: string;
};

const initial: State = { status: "loading", pending: false };
const subscribers = new Set<() => void>();
let state = initial;
let confirmed: WebsiteSavedLists | undefined;
let network: Promise<void> | undefined;
const queue: WebsiteListChanges[] = [];

function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}

function patchItems<T extends { id: string }>(items: T[], item: T, keepExisting?: true): T[] {
  if (keepExisting && items.some(previous => previous.id === item.id)) return items;
  return [item, ...items.filter(previous => previous.id !== item.id)];
}

function apply(lists: WebsiteSavedLists, change: ListChange): WebsiteSavedLists {
  switch (change.kind) {
    case "vehicle":
      return { ...lists, vehicles: patchItems(lists.vehicles, change.item, change.keepExisting) };
    case "kit":
      return { ...lists, kits: patchItems(lists.kits, change.item, change.keepExisting) };
    case "removeVehicle":
      return { ...lists, vehicles: lists.vehicles.filter(item => item.id !== change.id) };
    case "removeKit":
      return { ...lists, kits: lists.kits.filter(item => item.id !== change.id) };
    case "favorite": {
      const favorites = lists.favorites.filter(id => id !== change.id);
      return { ...lists, favorites: change.saved ? [change.id, ...favorites] : favorites };
    }
  }
}

function publish(status: State["status"], error?: string) {
  const lists = confirmed && queue.reduce((view, batch) =>
    batch.accountId === view.accountId ? batch.changes.reduce(apply, view) : view, confirmed);
  state = { status, lists, pending: queue.length > 0, error };
  subscribers.forEach(listener => listener());
}

export const accountListsSnapshot = () => state;
export function useAccountLists() {
  return useSyncExternalStore(subscribe, accountListsSnapshot, () => initial);
}

async function read() {
  const response = await fetch("/cont/salvate", { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (response.status === 401) {
    confirmed = undefined;
    const hadChanges = queue.length > 0;
    queue.length = 0;
    publish("guest", hadChanges ? "Sesiunea s-a încheiat. Modificările în așteptare nu au fost salvate." : undefined);
    return;
  }
  if (!response.ok) throw new Error("Saved lists unavailable");
  const loaded = await response.json() as WebsiteSavedLists;
  if (queue.some(batch => batch.accountId !== loaded.accountId)) {
    queue.length = 0;
    confirmed = loaded;
    publish("account", "Sesiunea s-a schimbat. Modificările în așteptare nu au fost salvate.");
    return;
  }
  confirmed = loaded;
  publish("account", state.pending ? state.error : undefined);
}

async function flush() {
  let rejected = false;
  while (queue.length) {
    const batch = queue[0];
    const result = await saveAccountLists(batch);
    if (result.status === "unavailable") throw new Error("Saved lists unavailable");
    if (result.status === "guest") {
      confirmed = undefined;
      queue.length = 0;
      publish("guest", "Sesiunea s-a schimbat. Modificările în așteptare nu au fost salvate.");
      return;
    }
    queue.shift();
    if (result.status === "saved") confirmed = result.lists;
    else rejected = true;
    publish("account", rejected ? "Unele modificări nu au putut fi salvate. Verifică datele și încearcă din nou." : undefined);
  }
}

export function refreshAccountLists() {
  if (network) return network;
  network = (queue.length ? flush() : read())
    .catch(() => {
      publish(confirmed ? "account" : "unavailable",
        queue.length ? "Modificările așteaptă sincronizarea. Apasă Reîncearcă sau verifică conexiunea."
          : "Sincronizarea este momentan indisponibilă.");
    })
    .finally(() => { network = undefined; });
  return network;
}

export function changeAccountLists(changes: ListChange[]) {
  if (!confirmed || !changes.length) return false;
  const accountId = confirmed.accountId;
  for (let start = 0; start < changes.length; start += 8) {
    queue.push({ accountId, changeId: crypto.randomUUID(), changes: changes.slice(start, start + 8) });
  }
  publish("account");
  if (network) void network.then(() => { if (queue.length && !state.error) void refreshAccountLists(); });
  else void refreshAccountLists();
  return true;
}
