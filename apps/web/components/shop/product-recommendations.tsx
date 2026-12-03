"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Product } from "../../lib/home";
import { ProductCarousel } from "../product-carousel";

const recentKey = "estbike-shop-recent-v1";
const recentEvent = "estbike-shop-recent";
const empty = "[]";

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(recentEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(recentEvent, listener);
  };
}
function getSnapshot() {
  try { return localStorage.getItem(recentKey) ?? empty; } catch { return empty; }
}
function readEntries(serialized: string): Product[] {
  try {
    const items: unknown = JSON.parse(serialized);
    if (!Array.isArray(items)) return [];
    return items.filter((item): item is Product =>
      typeof item?.slug === "string" && typeof item?.name === "string" &&
      typeof item?.price === "number" && typeof item?.rating === "number" &&
      typeof item?.reviews === "number" && typeof item?.image === "string" && Array.isArray(item?.universes)
    ).slice(0, 6);
  } catch { return []; }
}

export function RelatedCarousel({ title, items }: { title: string; items: readonly Product[] }) {
  return (
    <section className="shop-detail-related">
      <h2 className="eyebrow">{title}</h2>
      {items.length > 0 ? <ProductCarousel items={items} trackId={null} /> : <p>Produsele consultate vor apărea aici.</p>}
    </section>
  );
}

export function RecentlyViewed({ current }: { current: Product }) {
  const serialized = useSyncExternalStore(subscribe, getSnapshot, () => empty);
  const previous = readEntries(serialized).filter(({ slug }) => slug !== current.slug);
  useEffect(() => {
    try {
      const existing = readEntries(getSnapshot()).filter(({ slug }) => slug !== current.slug);
      localStorage.setItem(recentKey, JSON.stringify([current, ...existing].slice(0, 6)));
      window.dispatchEvent(new Event(recentEvent));
    } catch {
      // Browsing remains available if browser storage is disabled.
    }
  }, [current]);
  return <RelatedCarousel title="Produse vizualizate recent" items={previous.slice(0, 5)} />;
}
