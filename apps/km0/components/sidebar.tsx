"use client";

import Link from "next/link";
import { useState } from "react";
import { Bike, Boxes, ChartNoAxesCombined, ChevronRight, Compass, LayoutDashboard, PanelLeft, Settings, ShoppingBag, Wrench } from "lucide-react";
import { Wordmark } from "./entry";
import { routeFor } from "../lib/navigation";

type VisibleEntry = { id: string; label: string; children?: VisibleEntry[] };
export type VisibleGroup = { id: string; label: string; entries: VisibleEntry[] };
const groupIcons = {
  general: LayoutDashboard, comercial: ShoppingBag, showroom: Bike, catalog: Boxes, atelier: Wrench,
  "experienta-digitala": Compass, analiza: ChartNoAxesCombined, administrare: Settings,
};

const searchable = (value: string) => value.toLocaleLowerCase("ro").normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function Sidebar({ groups, active, activeGroup, activeParent }: {
  groups: VisibleGroup[]; active: string; activeGroup?: string; activeParent?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const term = searchable(query.trim());
  const matches = term ? groups.flatMap((group) => group.entries.flatMap((entry) => entry.children ?? [entry]))
    .filter((entry) => searchable(entry.label).includes(term)) : [];

  function link(item: VisibleEntry) {
    return <Link prefetch={false} key={item.id} href={routeFor(item.id)} aria-current={item.id === active ? "page" : undefined}
      className={item.id === active ? "nav-link current" : "nav-link"} onClick={() => setQuery("")}>
      <span>{item.label}</span>
    </Link>;
  }

  return <aside className={collapsed ? "sidebar sidebar-collapsed" : "sidebar"}>
    <div className="sidebar-brand"><Wordmark />
      <button className="sidebar-toggle" type="button" aria-controls="km0-navigation" aria-expanded={!collapsed}
        aria-label={collapsed ? "Extinde meniul" : "Restrânge meniul"} onClick={() => setCollapsed((value) => !value)}>
        <PanelLeft size={19} aria-hidden="true" />
      </button>
    </div>
    <div id="km0-navigation" hidden={collapsed}>
      <label className="nav-search"><span>Caută o secțiune</span><input type="search" value={query}
        placeholder="Caută o secțiune" onChange={(event) => setQuery(event.target.value)} /></label>
      <nav aria-label="Secțiuni KM0">
        {term ? matches.length ? matches.map(link) : <p className="nav-empty">Nicio secțiune găsită.</p>
          : groups.map((group) => {
            const Icon = groupIcons[group.id as keyof typeof groupIcons];
            const currentGroup = group.label === activeGroup;
            return <details className="nav-group" key={group.id} open={currentGroup} data-active={currentGroup || undefined}>
              <summary className="nav-summary">
                {Icon && <Icon className="nav-section-icon" size={16} aria-hidden="true" />}
                <span>{group.label}</span>
                <ChevronRight className="nav-chevron" size={15} aria-hidden="true" />
              </summary>
              <div className="nav-branch">
                {group.entries.map((entry) => {
                  if (!entry.children) return link(entry);
                  const currentParent = activeParent === entry.label;
                  return <details className="nav-children" open={currentParent} data-active={currentParent || undefined} key={entry.id}>
                    <summary className="nav-summary">
                      <span>{entry.label}</span>
                      <ChevronRight className="nav-chevron" size={15} aria-hidden="true" />
                    </summary>
                    <div className="nav-branch">{entry.children.map(link)}</div>
                  </details>;
                })}
              </div>
            </details>;
          })}
      </nav>
    </div>
  </aside>;
}
