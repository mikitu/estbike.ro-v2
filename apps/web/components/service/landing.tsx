import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Bike, CalendarDays, Check, ChevronRight, CircleDot, Clock3,
  MessageCircleMore, Mountain, Phone, ShieldCheck, Snowflake, Wrench,
} from "lucide-react";
import { universes } from "../../lib/adventure";
import { businessContact } from "../../lib/business";
import { serviceCataloguePath, serviceCategories, serviceCategoryHref, serviceHref, serviceUniverses } from "../../lib/service/config";
import { todayInRomania } from "../../lib/service/requests";
import { ArrowLink, Photo } from "../visuals";
import { serviceIcon } from "./icons";
import { QuickBooking } from "./quick-booking";
import { WorkshopDetails } from "./workshop-details";

const categoryIcons = { oil: serviceIcon("oil"), disc: CircleDot, suspension: serviceIcon("suspension"), engine: serviceIcon("engine"), wrench: Wrench, snow: Snowflake };
const universeIcons = { moto: serviceIcon("moto"), velo: Bike, "atv-ssv": serviceIcon("atv"), snow: serviceIcon("snowmobile"), marine: serviceIcon("watercraft") };
const benefits = [
  [Wrench, "Echipă specializată", "Discută cu echipa"],
  [ShieldCheck, "Piese originale", "și opțiuni compatibile"],
  [Clock3, "Programări flexibile", "în funcție de disponibilitate"],
  [BadgeCheck, "Transparență", "și costuri clare"],
  [Mountain, "Pregătire sezonieră", "Gata de aventură"],
] as const;
const steps = [
  [CalendarDays, "Soliciți programarea"],
  [Check, "Confirmăm detaliile"],
  [Wrench, "Efectuăm lucrările"],
  [universeIcons.moto, "Primești vehiculul pregătit de aventură"],
] as const;

export function ServiceHero() {
  return (
    <section className="svc-hero" aria-labelledby="svc-title">
      <Photo file="hero/service-hero.webp" alt="Ilustrație conceptuală cu un mecanic lucrând la motorul unei motociclete adventure" sizes="100vw" preload />
      <div className="shell svc-hero-grid">
        <div className="svc-hero-copy">
          <p className="eyebrow">Service &amp; Workshop</p>
          <h1 id="svc-title">Service<br />profesionist.</h1>
          <p className="svc-hero-tagline">Pentru orice aventură.</p>
          <p className="svc-hero-description">Întreținere. Reparații. Upgrade-uri. Pregătire sezonieră.</p>
          <div className="svc-actions">
            <ArrowLink className="button button-orange" href={serviceHref("programare")}>Programează service</ArrowLink>
            <ArrowLink className="button button-outline" href="#servicii">Vezi servicii</ArrowLink>
          </div>
        </div>
        <QuickBooking today={todayInRomania()} />
      </div>
    </section>
  );
}

export function ServiceBenefits() {
  return (
    <ul className="shell svc-benefits" aria-label="Repere pentru solicitările de service">
      {benefits.map(([Icon, title, description]) => <li key={title}><Icon aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span></li>)}
    </ul>
  );
}

export function ServiceCategories() {
  return (
    <section className="shell svc-categories" id="servicii" aria-labelledby="svc-categories-title">
      <div className="section-head">
        <h2 className="eyebrow" id="svc-categories-title">Serviciile noastre</h2>
        <ArrowLink href={serviceCataloguePath}>Vezi toate serviciile</ArrowLink>
      </div>
      <ServiceCategoryGrid />
    </section>
  );
}

export function ServiceCategoryGrid() {
  return (
    <>
      <ul className="svc-category-grid">
        {serviceCategories.map(({ id, title, description, image, icon }) => {
          const Icon = categoryIcons[icon];
          return <li key={id}>
            <Link className="svc-category" href={serviceCategoryHref(id)}>
              <Photo file={"services/service-" + image + ".webp"} sizes="(max-width: 950px) 48vw, 32vw" />
              <div><Icon aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span><ChevronRight aria-hidden="true" /></div>
            </Link>
          </li>;
        })}
      </ul>
      <p className="svc-caption">Categorii orientative. Echipa confirmă tipurile de lucrări și vehiculele acceptate.</p>
    </>
  );
}

export function ServiceInformation() {
  return (
    <div className="shell svc-information">
      <section aria-labelledby="svc-process-title">
        <h2 className="eyebrow" id="svc-process-title">Cum funcționează?</h2>
        <ol className="svc-process">
          {steps.map(([Icon, label], index) => <li key={label}>
            <span className="svc-process-icon"><Icon aria-hidden="true" /><span aria-hidden="true">{index + 1}</span></span>
            <strong>{label}</strong>
            {index < steps.length - 1 && <ArrowRight className="svc-step-arrow" aria-hidden="true" />}
          </li>)}
        </ol>
      </section>
      <section aria-labelledby="svc-help-title">
        <h2 className="eyebrow" id="svc-help-title">Ai nevoie de ajutor?</h2>
        <div className="svc-contact-list">
          <Link href={businessContact.url}><MessageCircleMore aria-hidden="true" /><div><strong>Discută cu echipa noastră</strong><small>Consultanță, recomandări, disponibilitate</small></div><ChevronRight aria-hidden="true" /></Link>
          <a href={businessContact.tel}><Phone aria-hidden="true" /><div><strong>Sună la contactul general EST BIKE</strong><small className="svc-highlight">{businessContact.phone}</small></div><ChevronRight aria-hidden="true" /></a>
        </div>
      </section>
    </div>
  );
}

export function ServiceUniverses() {
  return (
    <section className="svc-universes" aria-labelledby="svc-universes-title">
      <Photo file="services/service-universes-banner.webp" sizes="100vw" />
      <div className="shell svc-universes-inner">
        <h2 className="eyebrow" id="svc-universes-title">Service pentru toate<br /> universurile tale</h2>
        <ul>
          {universes.map(({ slug, shortName }) => {
            const Icon = universeIcons[slug];
            const { vehicle, description } = serviceUniverses[slug];
            return <li key={slug}><Link href={serviceHref("programare", { univers: slug, vehicul: vehicle })}>
              <Icon aria-hidden="true" /><strong>{shortName}</strong><small>{description}</small>
            </Link></li>;
          })}
        </ul>
        <p className="svc-caption">Solicită o verificare de disponibilitate pentru vehiculul tău.</p>
      </div>
    </section>
  );
}

export function WorkshopShowcase() {
  return (
    <section className="shell svc-workshop" aria-labelledby="svc-workshop-title">
      <figure>
        <div><Photo file="services/service-workshop.webp" alt="Ilustrație conceptuală a unui atelier moto cu elevatoare, motociclete și dulapuri de scule" sizes="(max-width: 640px) 92vw, 58vw" /></div>
        <figcaption>Ilustrație conceptuală de atelier</figcaption>
      </figure>
      <div>
        <h2 className="eyebrow" id="svc-workshop-title">Atelierul nostru</h2>
        <p>Un spațiu dedicat întreținerii, reparațiilor și pregătirii vehiculelor pentru următoarea aventură.</p>
        <WorkshopDetails />
      </div>
    </section>
  );
}

export function ServiceExperience() {
  return (
    <section className="svc-experience" aria-labelledby="svc-experience-title">
      <Photo file="services/service-experience-banner.webp" sizes="100vw" />
      <div className="shell">
        <h2 id="svc-experience-title">Pregătit pentru<br /> următoarea aventură?</h2>
        <p>Pregătește-ți vehiculul pentru următoarea aventură, pe orice teren, în orice anotimp.</p>
        <ArrowLink className="button button-outline" href={serviceHref("programare")}><CalendarDays aria-hidden="true" /> Programează service</ArrowLink>
      </div>
    </section>
  );
}
