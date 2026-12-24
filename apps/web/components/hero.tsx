import { adventureClub, events, offers } from "../lib/home";
import { categoryHref } from "../lib/shop/types";
import { serviceHref } from "../lib/service/config";
import { universeHref, universes } from "../lib/adventure";
import { HeroCarousel, type HeroSlide } from "./hero-carousel";
import { UniverseCard } from "./universe-card";

const slides = [
  {
    id: "orice-anotimp",
    label: "Vehicule",
    eyebrow: "Est Bike Adventure",
    image: "hero/aventura-orice-anotimp-rosu.webp",
    title: ["Orice teren.", "Orice anotimp.", "Zero limite."],
    intro: ["Pe asfalt, pe munte, pe zăpadă sau pe apă.", "Aventura începe aici."],
    primary: { label: "Explorează universurile", href: "#universuri" },
    secondary: { label: "Vezi ofertele", href: offers },
  },
  {
    id: "piese",
    label: "Piese și consumabile",
    eyebrow: "Piese și consumabile",
    image: "hero/aventura-piese.webp",
    title: ["Piesa potrivită.", "Vehicul pregătit.", "Gata de drum."],
    intro: ["Piese și consumabile pentru întreținere", "și pentru următoarea aventură."],
    primary: { label: "Explorează piesele", href: categoryHref("piese-consumabile") },
    secondary: { label: "Verifică dacă se potrivește", href: serviceHref("compatibilitate") },
  },
  {
    id: "comunitate",
    label: "Comunitate",
    eyebrow: "Comunitate",
    image: "hero/aventura-comunitate.webp",
    title: ["Drumuri noi.", "Oameni faini.", "Hai cu noi."],
    intro: ["Descoperă turele și evenimentele comunității", "și întâlnește alți pasionați de aventură."],
    primary: { label: "Vezi turele și evenimentele", href: events.href },
    secondary: { label: "Adventure Club", href: adventureClub.href },
  },
] as const satisfies readonly [HeroSlide, ...HeroSlide[]];

export function Hero() {
  return <HeroCarousel slides={slides} />;
}

export function AdventureUniverses() {
  return (
    <section className="universes" id="universuri" aria-labelledby="universes-title">
      <div className="section-head">
        <h2 id="universes-title" className="eyebrow">Explorează universurile noastre</h2>
      </div>
      <ul className="universe-grid">
        {universes.map((universe) => (
          <li key={universe.slug}>
            <UniverseCard
              name={universe.name}
              description={universe.disciplines.join(" · ")}
              href={universeHref(universe.slug)}
              image={universe.image}
              className={"universe-" + universe.slug}
              sizes={universe.slug === "moto" || universe.slug === "velo" ? "(max-width: 1024px) 460px, 45vw" : "(max-width: 900px) 240px, 21vw"}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
