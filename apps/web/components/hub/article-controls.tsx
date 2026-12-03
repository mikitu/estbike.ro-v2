"use client";

import { Bookmark, Link2, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const storageKey = "estbike.editorial-bookmarks.v1";
const eventName = "estbike-editorial-bookmarks";
const empty = "[]";

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener("storage", listener);
  };
}
function snapshot() {
  try { return localStorage.getItem(storageKey) ?? empty; } catch { return empty; }
}
function read(serialized: string): string[] {
  try {
    const value: unknown = JSON.parse(serialized);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}
const serverSnapshot = () => empty;

export function ArticleControls({ slug, title, path }: { slug: string; title: string; path: string }) {
  const saved = read(useSyncExternalStore(subscribe, snapshot, serverSnapshot)).includes(slug);
  const [message, setMessage] = useState("");
  const [manualLink, setManualLink] = useState("");
  const native = useSyncExternalStore(subscribe, () => typeof navigator.share === "function", () => false);

  function toggle() {
    try {
      const current = read(snapshot());
      localStorage.setItem(storageKey, JSON.stringify(saved ? current.filter(item => item !== slug) : [...current, slug]));
      window.dispatchEvent(new Event(eventName));
      setMessage(saved ? "Articol eliminat din salvări." : "Articol salvat în acest browser.");
    } catch { setMessage("Salvările nu sunt disponibile în acest browser."); }
  }

  async function copy() {
    const url = new URL(path, location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setManualLink("");
      setMessage("Link copiat.");
    } catch {
      setManualLink(url);
      setMessage("Selectează și copiază linkul articolului.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title, url: new URL(path, location.origin).href });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
    }
  }

  return <div className="hub-article-controls">
    <button type="button" aria-pressed={saved} onClick={toggle}><Bookmark aria-hidden="true" />{saved ? "Salvat" : "Salvează articolul"}</button>
    <button type="button" onClick={copy}><Link2 aria-hidden="true" />Copiază linkul</button>
    {native && <button type="button" onClick={share}><Share2 aria-hidden="true" />Distribuie</button>}
    <span role="status">{message}</span>
    {manualLink && <input aria-label="Linkul articolului" readOnly value={manualLink} onFocus={event => event.currentTarget.select()} />}
  </div>;
}
