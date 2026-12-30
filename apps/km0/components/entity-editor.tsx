"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import "./entity-editor.css";

export function EditorTabs({ tabs, base, active }: { tabs: Record<string, ReactNode>; base: string; active: string }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const current = nav.current?.querySelector("a[aria-current]") as HTMLElement;
    const container = nav.current;
    if (!current || !container) return;
    const align = () => {
      container.scrollLeft += current.getBoundingClientRect().left - container.getBoundingClientRect().left - 16;
    };
    const observer = new ResizeObserver(align);
    observer.observe(container);
    return () => observer.disconnect();
  }, [active]);
  return (
    <nav
      ref={nav}
      className="editor-tabs"
      aria-label="Secțiunile fișei"
      onKeyDown={(e) => {
        const items = Array.from(e.currentTarget.querySelectorAll("a"));
        const i = items.indexOf(e.target as HTMLAnchorElement);
        const index = (
          { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 } as Record<string, number>
        )[e.key];
        if (index !== undefined) {
          e.preventDefault();
          items[(index + items.length) % items.length].focus();
        }
      }}
    >
      {Object.entries(tabs).map(([id, label]) => (
        <Link key={id} prefetch={false} href={base + (base.includes("?") ? "&" : "?") + "tab=" + id} aria-current={active === id ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function EditorCard({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="editor-card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function DevicePreview({ src }: { src: string }) {
  const [size, setSize] = useState("100%");
  const [version, setVersion] = useState(0);
  return (
    <section className="editor-card device-preview">
      <div className="adventure-actions">
        {(
          [
            ["100%", "Desktop", Monitor],
            ["768px", "Tabletă", Tablet],
            ["390px", "Mobil", Smartphone],
          ] as const
        ).map(([width, label, Icon]) => (
          <button key={width} className="km0-action" aria-pressed={size === width} onClick={() => setSize(width)}>
            <Icon size={16} />
            {label}
          </button>
        ))}
        <button className="km0-action" onClick={() => setVersion(version + 1)}>
          <RefreshCw size={16} />
          Reîncarcă
        </button>
        <a className="km0-action" href={src} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} />
          Deschide previzualizarea
        </a>
      </div>
      <p>Versiunea salvată · Acțiunile publice sunt dezactivate.</p>
      <div className="device-frame">
        <iframe key={version} src={src} style={{ width: size }} title="Previzualizarea paginii publice" />
      </div>
    </section>
  );
}
