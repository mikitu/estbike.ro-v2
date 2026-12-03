import { Gem, Leaf, MapPin, Package, ShieldCheck, Target, UsersRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { aboutContent, aboutGallery } from "../lib/about";
import { asset } from "../lib/home";
import { ArrowLink, Photo } from "./visuals";

const icons = {
  package: Package,
  users: UsersRound,
  pin: MapPin,
  shield: ShieldCheck,
  target: Target,
  gem: Gem,
  leaf: Leaf,
};

export function AboutHero() {
  const { hero } = aboutContent;
  return (
    <section className="about-hero" aria-labelledby="about-title">
      <Photo file={hero.image} alt={hero.imageAlt} sizes="(max-width: 640px) 1400px, 100vw" preload />
      <div className="shell about-hero-copy">
        <p className="eyebrow">Despre noi</p>
        <h1 id="about-title">{hero.headline[0]}<br />{hero.headline[1]}</h1>
        <p>{hero.text[0]}<br />{hero.text[1]}</p>
      </div>
    </section>
  );
}

export function BrandPillars() {
  return (
    <section className="about-pillars" aria-label="Ce ne definește">
      <ul className="shell">
        {aboutContent.pillars.map((pillar) => {
          const Icon = pillar.icon === "mountain" ? null : icons[pillar.icon];
          return (
            <li key={pillar.title}>
              {Icon ? <Icon aria-hidden="true" strokeWidth={1.6} /> : <Image src={asset("brand/munte.svg")} width={56} height={40} alt="" className="about-pillar-mountain" />}
              <h2>{pillar.title}</h2>
              <p>{pillar.lines[0]}<br />{pillar.lines[1]}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function UniversePhotoGallery() {
  return (
    <ul className="about-gallery" aria-label="Cele cinci universuri de aventură">
      {aboutGallery.map((item) => (
        <li key={item.slug}>
          <Link href={item.href} className="about-gallery-card" style={{ objectPosition: item.position }}>
            <Photo file={item.image} alt={item.alt} sizes="(max-width: 640px) 138px, (max-width: 950px) 18vw, 10vw" />
            <span className="sr-only">Universul {item.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function BrandStory() {
  return (
    <section className="shell about-story" aria-labelledby="about-story-title">
      <div className="about-story-copy">
        <h2 className="eyebrow" id="about-story-title">Povestea noastră</h2>
        {aboutContent.story.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <UniversePhotoGallery />
    </section>
  );
}

export function BrandValues() {
  return (
    <section className="shell about-values" aria-labelledby="about-values-title">
      <h2 className="eyebrow" id="about-values-title">Valorile noastre</h2>
      <ul>
        {aboutContent.values.map((value) => {
          const Icon = icons[value.icon];
          return (
            <li key={value.title}>
              <Icon aria-hidden="true" strokeWidth={1.6} />
              <div>
                <h3>{value.title}</h3>
                <p>{value.lines[0]}<br />{" "}{value.lines[1]}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function BrandManifestoBanner() {
  const { manifesto } = aboutContent;
  return (
    <section className="community about-manifesto" aria-labelledby="about-manifesto-title">
      <Photo file={manifesto.image} alt={manifesto.imageAlt} sizes="(max-width: 640px) 900px, 100vw" />
      <div className="shell about-manifesto-inner">
        <h2 id="about-manifesto-title">{manifesto.headline[0]}<br />{manifesto.headline[1]}<br />{manifesto.headline[2]}</h2>
        <p>{manifesto.text}</p>
        <ArrowLink className="button button-outline" href={manifesto.action.href}>{manifesto.action.text}</ArrowLink>
      </div>
    </section>
  );
}
