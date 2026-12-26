"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronUp, X } from "lucide-react";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import {
  getPreferenceSnapshot, getServerPreferenceSnapshot, parsePreference,
  subscribeToPreference, updatePreference,
} from "./preference";
import "./nea-gica.css";

import { neaGicaPortrait } from "../../lib/nea-gica-design";
const dateFormat = new Intl.DateTimeFormat("ro-RO", {
  day: "numeric", month: "short", timeZone: "Europe/Bucharest",
});

// Presentation input. The caller must supply a published tip from the canonical source.
type DailyTip = {
  id: string;
  publishedAt: string;
  universeLabel: string;
  categoryLabel: string;
  headline: string;
  content: string;
};

export function NeaGica({ tip, archiveHref }: { tip?: DailyTip; archiveHref?: string }) {
  if (!tip) return null;
  return <DailyTipPanel tip={tip} archiveHref={archiveHref} />;
}

function DailyTipPanel({ tip, archiveHref }: { tip: DailyTip; archiveHref?: string }) {
  const snapshot = useSyncExternalStore(subscribeToPreference, getPreferenceSnapshot, getServerPreferenceSnapshot);
  const { collapsed, lastViewedTipId } = parsePreference(snapshot ?? "{}");
  const panelId = useId();
  const headingId = useId();
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headline = useRef<HTMLHeadingElement>(null);
  const widget = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const { id } = tip;

  useEffect(() => {
    if (snapshot === null || collapsed || lastViewedTipId === id || !headline.current) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .5 || document.visibilityState !== "visible") return;
      if (!parsePreference(getPreferenceSnapshot()).collapsed) {
        updatePreference({ lastViewedTipId: id });
      }
      observer.disconnect();
    }, { threshold: .5 });

    const target = headline.current;
    const observe = () => {
      observer.unobserve(target);
      if (document.visibilityState === "visible") observer.observe(target);
    };
    observe();
    document.addEventListener("visibilitychange", observe);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", observe);
    };
  }, [collapsed, id, lastViewedTipId, snapshot]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;

    if (collapsed) {
      widget.current?.focus({ preventScroll: true });
      return;
    }

    const section = panel.current;
    if (!section) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading.current?.focus({ preventScroll: true });
    const headlineBounds = headline.current?.getBoundingClientRect();
    if (section.getBoundingClientRect().top < 0 || (headlineBounds && headlineBounds.bottom > window.innerHeight)) {
      section.scrollIntoView({ block: "start", behavior: reducedMotion ? "instant" : "smooth" });
    }
    if (!reducedMotion) {
      section.animate([{ opacity: .65, translate: "0 4px" }, { opacity: 1, translate: "0 0" }], {
        duration: 180, easing: "ease-out",
      });
    }
  }, [collapsed]);

  function setCollapsed(value: boolean) {
    moveFocus.current = true;
    updatePreference({ collapsed: value });
  }

  // Read the browser preference before displaying either state.
  if (snapshot === null) return null;

  const unread = lastViewedTipId !== id;
  return (
    <>
      <section className="nea-gica" id={panelId} aria-labelledby={headingId} ref={panel} hidden={collapsed}>
        <div className="nea-gica-portrait">
          <Image src={neaGicaPortrait} alt="Nea Gică în atelier" fill unoptimized />
        </div>
        <div className="nea-gica-copy">
          <div className="nea-gica-header">
            <h2 className="site-section-title" id={headingId} ref={heading} tabIndex={-1}>Sfatul zilei cu Nea Gică</h2>
            <time dateTime={tip.publishedAt}><CalendarDays size={15} aria-hidden="true" />{dateFormat.format(new Date(tip.publishedAt)).replace(/\.$/, "")}</time>
            <button className="nea-gica-close" type="button" aria-label="Restrânge sfatul zilei" aria-controls={panelId} aria-expanded="true" onClick={() => setCollapsed(true)}>
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          <p className="nea-gica-category">{tip.universeLabel}<span aria-hidden="true">·</span>{tip.categoryLabel}</p>
          <h3 ref={headline}>{tip.headline}</h3>
          <p className="nea-gica-content">{tip.content}</p>
          {archiveHref && (
            <Link className="site-action site-action-primary nea-gica-archive" href={archiveHref}>
              Mai multe sfaturi de la Nea Gică <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
      </section>
      {collapsed && (
        <button className="nea-gica-widget" type="button" ref={widget} aria-controls={panelId} aria-expanded="false" onClick={() => setCollapsed(false)}>
          <span className="nea-gica-avatar" aria-hidden="true"><Image src={neaGicaPortrait} alt="" fill unoptimized /></span>
          <span className="nea-gica-widget-label"><strong>Nea Gică</strong><span>Sfatul zilei</span></span>
          <ChevronUp size={16} aria-hidden="true" />
          {unread && <><span className="nea-gica-unread" aria-hidden="true" /><span className="sr-only">Sfat nou</span></>}
        </button>
      )}
    </>
  );
}
