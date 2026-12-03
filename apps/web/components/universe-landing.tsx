import type { CSSProperties } from "react";
import type { UniverseLanding as Content } from "../lib/universe-landing";
import { AdventurePicks } from "./adventure-picks";
import { AdventureHub } from "./editorial";
import { EquipmentCategories } from "./equipment";
import { ExperienceBanner } from "./experience-banner";
import { UniverseCard } from "./universe-card";
import { UniverseRoutes } from "./universe-routes";
import { ArrowLink, Photo } from "./visuals";

export function UniverseHero({ title, hero }: Pick<Content, "title" | "hero">) {
  return (
    <section className="universe-hero" aria-labelledby="universe-hero-title">
      <Photo file={hero.image} alt={hero.imageAlt} sizes="(max-width: 640px) 1100px, (max-width: 1024px) 980px, 100vw" preload />
      <div className="shell universe-hero-copy">
        <p className="eyebrow">{hero.eyebrow ?? "Universul " + title}</p>
        <h1 id="universe-hero-title">{title}</h1>
        <p className="universe-hero-subtitle">{hero.subtitle}</p>
        <p className="universe-hero-description">{hero.description}</p>
        <div className="universe-hero-actions">
          <ArrowLink className="button button-orange" href="#echipamente">Explorează echipamentele</ArrowLink>
          <ArrowLink className="button button-outline" href={hero.offers.href}>{hero.offers.label}</ArrowLink>
        </div>
      </div>
    </section>
  );
}

export function UniverseDisciplineGrid({ disciplines, disciplineLabel = "Stiluri de riding" }: Pick<Content, "disciplines" | "disciplineLabel">) {
  return (
    <section className="universes universe-disciplines" aria-label={disciplineLabel}>
      <ul className="universe-grid" data-compact={disciplines.length <= 4 ? "" : undefined} style={{ "--discipline-columns": disciplines.length } as CSSProperties}>
        {disciplines.map((discipline) => (
          <li key={discipline.name}>
            <UniverseCard {...discipline} sizes={`(max-width: 950px) 205px, ${Math.ceil(100 / disciplines.length)}vw`} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function UniverseLanding({ content }: { content: Content }) {
  return (
    <main id="continut" className="universe-landing" data-universe={content.id}>
      <UniverseHero title={content.title} hero={content.hero} />
      <UniverseDisciplineGrid disciplines={content.disciplines} disciplineLabel={content.disciplineLabel} />
      <EquipmentCategories
        title={content.equipment.title}
        items={content.equipment.items}
        browseHref={content.equipment.browse.href}
        browseLabel={content.equipment.browse.label}
        showFilters={false}
      />
      <AdventurePicks {...content.picks} note="Date demonstrative · Imagini ilustrative" />
      <UniverseRoutes {...content.routes} />
      <AdventureHub
        title={content.editorial.title}
        description={content.editorial.description}
        items={content.editorial.items}
        browseHref={content.editorial.browse.href}
      />
      <ExperienceBanner content={content.experience} className="universe-experience" />
    </main>
  );
}
