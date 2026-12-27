"use client";

import { ArrowDownToLine, Bookmark, MapPin, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { RideShare } from "./ride-controls";

const bookmarkPrefix = "estbike.adventure-route-bookmark.v1:";
const bookmarkChange = "estbike-adventure-route-bookmark-change";

function subscribeBookmarks(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(bookmarkChange, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(bookmarkChange, onChange);
  };
}

function hasBookmark(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

type RouteFeatureActionsProps = {
  id: string;
  title: string;
  href: string;
  mapHref?: string;
  gpxHref?: string;
  officialGpxHref?: string;
};

export function RouteFeatureActions({ id, title, href, mapHref, gpxHref, officialGpxHref }: RouteFeatureActionsProps) {
  const key = bookmarkPrefix + id;
  const saved = useSyncExternalStore(subscribeBookmarks, () => hasBookmark(key), () => false);
  const [message, setMessage] = useState("");

  function toggleSaved() {
    try {
      if (hasBookmark(key)) {
        localStorage.removeItem(key);
        setMessage("Traseu eliminat din salvările acestui browser.");
      } else {
        localStorage.setItem(key, "1");
        setMessage("Traseu salvat în acest browser.");
      }
      window.dispatchEvent(new Event(bookmarkChange));
    } catch {
      setMessage("Salvările nu sunt disponibile în acest browser.");
    }
  }

  return <div className="rf-actions">
    {gpxHref ? <a className="rf-button rf-primary" href={gpxHref}>
      <ArrowDownToLine aria-hidden="true" />Descarcă GPS (GPX)
    </a> : officialGpxHref ? <a className="rf-button rf-primary" href={officialGpxHref} target="_blank" rel="noopener noreferrer">
      <ArrowDownToLine aria-hidden="true" />Descarcă GPX oficial
    </a> : mapHref && <Link className="rf-button rf-primary" href={mapHref}>
      <MapPin aria-hidden="true" />Vezi harta
    </Link>}
    <button className="rf-button" type="button" aria-pressed={saved} onClick={toggleSaved}>
      <Bookmark aria-hidden="true" />{saved ? "Salvat" : "Salvează"}
    </button>
    <RideShare title={title} href={href} manualLabel="Link către traseu" />
    {message && <span className="rf-action-status" role="status">{message}</span>}
  </div>;
}

const zoomLevels = [1, 1.25, 1.5, 1.75, 2];

export function RouteMapZoom({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(0);
  const canvasId = useId();
  const lastStep = zoomLevels.length - 1;

  return <div className="rf-map-viewport">
    <div className="rf-map-canvas" id={canvasId} style={{ transform: `scale(${zoomLevels[step]})` }}>
      {children}
    </div>
    <div className="rf-map-zoom" role="group" aria-label="Zoom hartă">
      <button type="button" aria-label="Mărește harta" aria-controls={canvasId} aria-disabled={step === lastStep}
        onClick={() => setStep(current => Math.min(current + 1, lastStep))}>
        <Plus aria-hidden="true" />
      </button>
      <button type="button" aria-label="Micșorează harta" aria-controls={canvasId} aria-disabled={step === 0}
        onClick={() => setStep(current => Math.max(current - 1, 0))}>
        <Minus aria-hidden="true" />
      </button>
    </div>
    <span className="sr-only" aria-live="polite">Zoom {zoomLevels[step] * 100}%</span>
  </div>;
}
