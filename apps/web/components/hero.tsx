import { ArrowLink, Photo } from "./visuals";
import { discover, universes } from "../lib/home";

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <Photo file="hero/moto-apus.webp" sizes="(max-width: 640px) 1500px, (max-width: 1024px) 1150px, 113vw" preload />
      <div className="hero-shade" />
      <div className="shell hero-inner">
        <p className="eyebrow">Est Bike Adventure</p>
        <h1 id="hero-title">Aventura începe acolo<br />unde <em>se termină drumul.</em></h1>
        <p className="hero-intro">Echipamentul potrivit. Oamenii potriviți. Următoarea ta aventură.</p>
        <div className="hero-actions">
          <ArrowLink className="button button-orange" href={discover("moto")}><span>Explorează Moto</span></ArrowLink>
          <ArrowLink className="button button-outline" href={discover("velo")}><span>Explorează Velo</span></ArrowLink>
        </div>
        <p className="hero-tagline">Două roți.<br />Zero limite.</p>
      </div>
    </section>
  );
}

export function AdventureUniverses() {
  return (
    <section className="universe-grid" aria-label="Alege-ți aventura">
      {universes.map((universe) => (
        <ArrowLink key={universe.slug} href={discover(universe.slug)} className={"universe-card universe-" + universe.slug}>
          <Photo file={universe.image} sizes="(max-width: 640px) max(465px, 91vw), (max-width: 1024px) 490px, 48vw" />
          <span className="universe-copy">
            <span>Universul</span>
            <strong>{universe.name}</strong>
            <small>{universe.disciplines}</small>
          </span>
        </ArrowLink>
      ))}
    </section>
  );
}
