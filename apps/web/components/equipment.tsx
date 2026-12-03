"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { universes, type UniverseId } from "../lib/adventure";
import { categories, type EquipmentCategory } from "../lib/home";
import { categoryHref } from "../lib/shop/types";
import { ArrowLink, Photo } from "./visuals";

const filters = [{ slug: "all", name: "Toate" }, ...universes.map(({ slug, shortName }) => ({ slug, name: shortName }))] as const;

function filteredCategory(slug: string, universe: UniverseId) {
  if (universe === "marine" && slug === "protectie") return "veste-salvare";
  if (universe === "marine" && slug === "bagaje") return "accesorii";
  if ((universe === "velo" || universe === "atv-ssv") && slug === "protectie") return "casti";
  if (universe === "velo" && slug === "bagaje") return "rucsacuri";
  if (universe === "atv-ssv" && slug === "piese-consumabile") return "accesorii";
  return slug;
}

export function EquipmentCategories({
  title = "Explorează echipamentul",
  browseHref = categoryHref(),
  browseLabel = "Vezi toate categoriile",
  items = categories,
  showFilters = true,
}: {
  title?: string;
  browseHref?: string;
  browseLabel?: string;
  items?: readonly EquipmentCategory[];
  showFilters?: boolean;
}) {
  const [active, setActive] = useState<"all" | UniverseId>("all");
  const visibleCategories = active === "all" ? items : items.filter((category) => category.universes.includes(active));

  return (
    <section className="shell equipment" id="echipamente" aria-labelledby="equipment-title">
      <div className={showFilters ? "section-head equipment-head" : "section-head"}>
        <h2 id="equipment-title" className={showFilters ? undefined : "eyebrow"}>{title}</h2>
        {showFilters && <div className="equipment-filters" role="group" aria-label="Filtrează echipamentul după univers">
          {filters.map(({ slug, name }) => (
            <button key={slug} type="button" aria-pressed={active === slug} aria-controls="equipment-results" onClick={() => setActive(slug)}>
              {name}
            </button>
          ))}
        </div>}
        <ArrowLink href={active === "all" ? browseHref : categoryHref(undefined, active)}>{browseLabel}</ArrowLink>
      </div>
      {showFilters && <p className={active === "all" ? "sr-only" : "equipment-filter-status"} role="status">
        {active === "all" ? "Toate categoriile sunt afișate." : visibleCategories.length + " categorii · Selecție orientativă"}
      </p>}
      <ul
        className="equipment-grid"
        id="equipment-results"
        key={active}
        data-dense={items.length > 8 ? "" : undefined}
        style={{ "--equipment-columns": items.length } as CSSProperties}
      >
        {visibleCategories.map(({ slug, name, href, image }) => (
          <li key={slug}>
            <Link className="equipment-card" href={active === "all" ? href : categoryHref(filteredCategory(slug, active), active)}>
              <span className="equipment-photo"><Photo file={image} sizes="(max-width: 850px) 120px, 11vw" /></span>
              <span>{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
