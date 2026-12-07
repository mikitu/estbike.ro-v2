"use client";

import { useSyncExternalStore } from "react";
import { kitId, validateKit, type KitConfig, type SavedKit } from "./state";

const key = "estbike.kit.v1";
const event = "estbike:kit-storage";
const empty = "{}";
type State = { current?: KitConfig; draft?: KitConfig; saved: SavedKit[] };
function read() {
  try { return localStorage.getItem(key) ?? empty; } catch { return empty; }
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
    localStorage.setItem(key,JSON.stringify(update(parse(read()))));
    window.dispatchEvent(new Event(event));
    return true;
  } catch { return false; }
}
export function useKitStorage() { return parse(useSyncExternalStore(subscribe, read, () => empty)); }
export const storeCurrentKit = (current?: KitConfig) => write(previous => ({ ...previous, current, draft:undefined }));
export const saveKit = (kit: SavedKit) => write(previous => ({ ...previous, saved:[kit,...previous.saved.filter(item => item.id !== kit.id)].slice(0,50) }));
export const deleteKit = (id: string) => write(previous => ({ ...previous,saved:previous.saved.filter(item => item.id !== id) }));
export const storeDraftKit = (current: KitConfig, draft: KitConfig) => write(previous => ({ ...previous, current, draft }));
