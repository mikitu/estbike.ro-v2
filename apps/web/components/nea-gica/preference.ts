const storageKey = "estbike.nea-gica";
const preferenceEvent = "estbike:nea-gica-preference";
const defaultPreference = "{}";
let memoryPreference: string | undefined;

export function getPreferenceSnapshot() {
  if (memoryPreference !== undefined) return memoryPreference;
  try {
    return window.localStorage.getItem(storageKey) ?? defaultPreference;
  } catch {
    return defaultPreference;
  }
}

export function getServerPreferenceSnapshot() {
  return null;
}

export function subscribeToPreference(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) listener();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(preferenceEvent, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(preferenceEvent, listener);
  };
}

type Preference = { collapsed: boolean; lastViewedTipId?: string };

export function parsePreference(snapshot: string): Preference {
  try {
    const value = JSON.parse(snapshot);
    return {
      collapsed: value?.collapsed === true,
      lastViewedTipId: typeof value?.lastViewedTipId === "string" ? value.lastViewedTipId : undefined,
    };
  } catch {
    return { collapsed: false };
  }
}

export function updatePreference(change: Partial<Preference>) {
  const current = parsePreference(getPreferenceSnapshot());
  const next = JSON.stringify({ ...current, ...change });
  try {
    window.localStorage.setItem(storageKey, next);
    memoryPreference = undefined;
  } catch {
    memoryPreference = next;
  }
  window.dispatchEvent(new Event(preferenceEvent));
}
