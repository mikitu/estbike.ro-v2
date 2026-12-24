import type { CSSProperties, ReactNode } from "react";
import type { UniverseLanding as Content } from "../lib/universe-landing";
import { AdventurePicks } from "./adventure-picks";
import { AdventureHub } from "./editorial";
import { EquipmentCategories } from "./equipment";
import { ExperienceBanner } from "./experience-banner";
import { UniverseCard } from "./universe-card";
import { UniverseRoutes } from "./universe-routes";
import { vehicleLink,vehicleNav,vehicleSegments,vehiclesPath } from "../lib/vehicles/config";
import { adventureRead, detailHref, localAdventurePreview } from "../lib/adventure-hub";
import { kitHref } from "../lib/kit/config";
import { serviceHref } from "../lib/service/config";
import { ArrowLink, Photo } from "./visuals";

export function UniverseHero({ id, title, hero }: Pick<Content, "id" | "title" | "hero">) {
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
          <ArrowLink className="button button-outline" href={serviceHref("programare", { univers: id })}>Service</ArrowLink>
        </div>
      </div>
    </section>
  );
}

export function UniverseDisciplineGrid({ id, disciplines, disciplineLabel = "Stiluri de riding" }: Pick<Content, "disciplines" | "disciplineLabel" | "id">) {
  return (
    <section className="universes universe-disciplines" aria-label={disciplineLabel}>
      <ul className="universe-grid" data-compact={disciplines.length <= 4 ? "" : undefined} style={{ "--discipline-columns": disciplines.length } as CSSProperties}>
        {disciplines.map((discipline) => {
          const typeLink=vehicleNav[id].find(([name])=>name.toLowerCase()===discipline.name.toLowerCase());
          const segment=vehicleSegments[id].find(([,name])=>name.toLowerCase()===discipline.name.toLowerCase());
          const href=typeLink?vehicleLink({univers:id,[typeLink[1]]:typeLink[2]}):segment?vehicleLink({univers:id,segment:segment[0]}):discipline.href;
          return <li key={discipline.name}>
            <UniverseCard {...discipline} href={href} sizes={`(max-width: 950px) 205px, ${Math.ceil(100 / disciplines.length)}vw`} />
          </li>;
        })}
      </ul>
    </section>
  );
}

export async function UniverseLanding({ content, beforeDisciplines }: { content: Content; beforeDisciplines?: ReactNode }) {
  const demo = localAdventurePreview();
  const entry = demo ? await adventureRead(client=>client.browse({kind:"experience",universe:content.id,limit:1,sort:"featured"})) : undefined;
  const experience = entry?.data?.items[0];
  return (
    <main id="continut" className="universe-landing" data-universe={content.id}>
      <UniverseHero id={content.id} title={content.title} hero={content.hero} />
      {beforeDisciplines}
      <UniverseDisciplineGrid id={content.id} disciplines={content.disciplines} disciplineLabel={content.disciplineLabel} />
      <EquipmentCategories
        title={content.equipment.title}
        items={content.equipment.items}
        browseHref={content.equipment.browse.href}
        browseLabel={content.equipment.browse.label}
        showFilters={false}
      />
      <div className="shell universe-kit-link"><ArrowLink href={vehicleLink({univers:content.id})}>Descoperă vehiculele</ArrowLink><ArrowLink href={vehicleLink({univers:content.id,sursa:"universe_page"},vehiclesPath+"/marci")}>Mărci de vehicule</ArrowLink><ArrowLink href={kitHref({ univers: content.id, sursa: "universe_page" })}>Configurează-ți echipamentul</ArrowLink></div>
      <AdventurePicks {...content.picks} note="Date demonstrative · Imagini ilustrative" />
      <UniverseRoutes universe={content.id} {...content.routes} />
      <AdventureHub universe={content.id}
        title={content.editorial.title}
        description={content.editorial.description}
        items={content.editorial.items}
        browseHref={content.editorial.browse.href}
      />
      <ExperienceBanner content={experience?{...content.experience,heading:content.experience.heading,
        description:[experience.title,experience.summary],action:{href:detailHref(experience.kind,experience.slug),label:"Vezi experiența demonstrativă"}}:content.experience} className="universe-experience" />
    </main>
  );
}
