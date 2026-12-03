"use client";

import { useState } from "react";
import { ArrowLink, Photo } from "./visuals";

export type HeroSlide = {
  id: string;
  image: string;
  title: readonly [string, string, string];
  intro: readonly [string, string];
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
};

export function HeroCarousel({ slides, indicatorCount }: { slides: readonly [HeroSlide, ...HeroSlide[]]; indicatorCount: number }) {
  const [active, setActive] = useState(0);
  const slide = slides[active];

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-visual">
        <Photo key={slide.id} file={slide.image} sizes="(max-width: 640px) 700px, (max-width: 1825px) 100vw, 1825px" preload={active === 0} />
      </div>
      <div className="hero-shade" />
      <div className="shell hero-inner" aria-live={slides.length > 1 ? "polite" : undefined}>
        <p className="eyebrow">Est Bike Adventure</p>
        <h1 id="hero-title">{slide.title[0]}<br />{slide.title[1]}<br /><em>{slide.title[2]}</em></h1>
        <p className="hero-intro">{slide.intro[0]}<br />{slide.intro[1]}</p>
        <div className="hero-actions">
          <ArrowLink className="button button-orange" href={slide.primary.href}>{slide.primary.label}</ArrowLink>
          <ArrowLink className="button button-outline" href={slide.secondary.href}>{slide.secondary.label}</ArrowLink>
        </div>
      </div>
      <div className="hero-indicators" aria-label={slides.length > 1 ? "Imagini de prezentare" : undefined} role={slides.length > 1 ? "group" : undefined}>
        {Array.from({ length: Math.max(slides.length, indicatorCount) }, (_, index) =>
          slides.length > 1 && index < slides.length
            ? <button key={slides[index].id} type="button" aria-label={"Imaginea " + (index + 1)} aria-pressed={index === active} onClick={() => setActive(index)} />
            : <span key={index} data-active={index === active} aria-hidden="true" />
        )}
      </div>
    </section>
  );
}
