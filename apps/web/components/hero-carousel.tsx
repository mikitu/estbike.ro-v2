"use client";

import { useState } from "react";
import { ArrowLink, Photo } from "./visuals";

export type HeroSlide = {
  id: string;
  label: string;
  eyebrow: string;
  image: string;
  title: readonly [string, string, string];
  intro: readonly [string, string];
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
};

export function HeroCarousel({ slides }: { slides: readonly [HeroSlide, ...HeroSlide[]] }) {
  const [{ active, previous }, setSlide] = useState<{ active: number; previous: number | null }>({
    active: 0,
    previous: null,
  });

  return (
    <section className="hero hero-band" aria-label="Est Bike Adventure">
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          className="hero-scene"
          data-scene={slide.id}
          data-state={index === active ? "active" : index === previous ? "previous" : undefined}
          data-entering={index === active && previous !== null ? "" : undefined}
          aria-hidden="true"
        >
          <div className="hero-visual">
            <Photo
              file={slide.image}
              sizes={index === 0 ? "(max-width: 640px) 700px, (max-width: 1825px) 100vw, 1825px" : "(max-width: 640px) 700px, 100vw"}
              preload={index === 0}
            />
          </div>
          <div className="hero-shade" />
        </div>
      ))}
      <div className="hero-copy" aria-live="polite">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className="shell hero-inner"
            data-active={index === active}
            data-entering={index === active && previous !== null ? "" : undefined}
            inert={index !== active}
          >
            <p className="eyebrow">{slide.eyebrow}</p>
            <h1>{slide.title[0]}<br />{slide.title[1]}<br /><em>{slide.title[2]}</em></h1>
            <p className="hero-intro">{slide.intro[0]}<br />{slide.intro[1]}</p>
            <div className="hero-actions">
              <ArrowLink className="button button-orange" href={slide.primary.href}>{slide.primary.label}</ArrowLink>
              <ArrowLink className="button button-outline" href={slide.secondary.href}>{slide.secondary.label}</ArrowLink>
            </div>
          </div>
        ))}
      </div>
      <div className="hero-indicators" aria-label="Alege tema caruselului" role="group">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            aria-label={slide.label}
            aria-pressed={index === active}
            onClick={() => setSlide(current => index === current.active ? current : { active: index, previous: current.active })}
          />
        ))}
      </div>
    </section>
  );
}
