"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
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

const autoplayDelay = 8_000;

export function HeroCarousel({ slides }: { slides: readonly [HeroSlide, ...HeroSlide[]] }) {
  const [{ active, previous }, setSlide] = useState<{ active: number; previous: number | null }>({
    active: 0,
    previous: null,
  });

  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [canAutoplay, setCanAutoplay] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateAutoplay = () => setCanAutoplay(!motion.matches && !document.hidden);
    updateAutoplay();
    motion.addEventListener("change", updateAutoplay);
    document.addEventListener("visibilitychange", updateAutoplay);
    return () => {
      motion.removeEventListener("change", updateAutoplay);
      document.removeEventListener("visibilitychange", updateAutoplay);
    };
  }, []);

  const rotating = playing && canAutoplay && !hovered && slides.length > 1;

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setTimeout(() => {
      setSlide({ active: (active + 1) % slides.length, previous: active });
    }, autoplayDelay);
    return () => window.clearTimeout(timer);
  }, [active, rotating, slides.length]);

  return (
    <section
      className="hero hero-band"
      aria-label="Est Bike Adventure"
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={event => { if (event.target.matches(":focus-visible")) setPlaying(false); }}
    >
      <button
        className="hero-playback"
        type="button"
        aria-label={playing ? "Oprește redarea automată" : "Pornește redarea automată"}
        onClick={() => setPlaying(current => !current)}
      >
        {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
      </button>
      <div className="hero-artwork" aria-hidden="true">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className="hero-scene"
            data-scene={slide.id}
            data-state={index === active ? "active" : index === previous ? "previous" : undefined}
            data-entering={index === active && previous !== null ? "" : undefined}
          >
            <div className="hero-panorama">
              <div className="hero-visual">
                <Photo
                  file={slide.image}
                  sizes={index === 0 ? "(max-width: 640px) 700px, (max-width: 1825px) 100vw, 1825px" : "(max-width: 640px) 700px, 100vw"}
                  preload={index === 0}
                />
              </div>
              <div className="hero-shade" />
            </div>
          </div>
        ))}
      </div>
      <div className="hero-copy" aria-live={rotating ? "off" : "polite"}>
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
