import { offers } from "../lib/home";
import { universeHref, universes } from "../lib/adventure";
import { HeroCarousel, type HeroSlide } from "./hero-carousel";
import { UniverseCard } from "./universe-card";

const slides = [
  {
    id: "orice-anotimp",
    image: "hero/aventura-orice-anotimp.webp",
    title: ["Orice teren.", "Orice anotimp.", "Zero limite."],
    intro: ["Pe asfalt, pe munte, pe zăpadă sau pe apă.", "Aventura începe aici."],
    primary: { label: "Explorează universurile", href: "#universuri" },
    secondary: { label: "Vezi ofertele", href: offers },
  },
] as const satisfies readonly [HeroSlide, ...HeroSlide[]];

export function Hero() {
  return (
    <div className="hero-band">
      <HeroCarousel slides={slides} indicatorCount={3} />
    </div>
  );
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
