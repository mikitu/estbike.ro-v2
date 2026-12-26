"use client";

import { useSyncExternalStore } from "react";
import { accountListsSnapshot, changeAccountLists, useAccountLists } from "../account-lists";
import { kitId, validateKit, type KitConfig, type SavedKit } from "./state";

const key = "estbike.kit.v1";
const event = "estbike:kit-storage";
const empty = "{}";
type State = { current?: KitConfig; draft?: KitConfig; saved: SavedKit[] };
function readKey(storageKey: string) {
  try { return localStorage.getItem(storageKey) ?? empty; } catch { return empty; }
}
function draftKey() {
  const account = accountListsSnapshot();
  return account.lists ? key + "." + account.lists.accountId : key;
}
function read() {
  const account = accountListsSnapshot();
  return account.status === "guest" || account.lists ? readKey(draftKey()) : empty;
}
function parse(raw: string): State {
  try {
    const json = JSON.parse(raw);
    const saved = !Array.isArray(json.saved) ? [] : json.saved.flatMap((item: SavedKit) => {
      if (!item || !kitId(item.id) || typeof item.name !== "string" || typeof item.updatedAt !== "string" || !Number.isSafeInteger(item.total)) return [];
      const config = validateKit(item.config);
      return config ? [{ ...item, name:item.name.slice(0,70), config }] : [];
    });
    return { current:validateKit(json.current), draft:validateKit(json.draft), saved };
  } catch { return { saved:[] }; }
}
function subscribe(listener: () => void) {
  window.addEventListener(event,listener);
  window.addEventListener("storage",listener);
  return () => { window.removeEventListener(event,listener); window.removeEventListener("storage",listener); };
}
function write(update: (before: State) => State) {
  try {
    const account = accountListsSnapshot();
    if (!account.lists && account.status !== "guest") return false;
    localStorage.setItem(draftKey(), JSON.stringify(update(parse(read()))));
    window.dispatchEvent(new Event(event));
    return true;
  } catch { return false; }
}
export const browserSavedKits = () => parse(readKey(key)).saved;

export function useKitStorage() {
  const account = useAccountLists();
  const local = parse(useSyncExternalStore(subscribe, read, () => empty));
  return { ...local, saved: account.lists?.kits ?? local.saved, synced: Boolean(account.lists), ready: Boolean(account.lists || account.status === "guest") };
}

export const storeCurrentKit = (current?: KitConfig) => write(previous => ({ ...previous, current, draft: undefined }));

export function saveKit(kit: SavedKit) {
  if (accountListsSnapshot().lists) return changeAccountLists([{ kind: "kit", item: kit }]);
  return write(previous => ({ ...previous, saved: [kit, ...previous.saved.filter(item => item.id !== kit.id)].slice(0, 50) }));
}

export function deleteKit(id: string) {
  if (accountListsSnapshot().lists) return changeAccountLists([{ kind: "removeKit", id }]);
  return write(previous => ({ ...previous, saved: previous.saved.filter(item => item.id !== id) }));
}

export const storeDraftKit = (current: KitConfig, draft: KitConfig) => write(previous => ({ ...previous, current, draft }));
