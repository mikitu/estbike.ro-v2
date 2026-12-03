import type { ReactNode } from "react";
import type { ExperienceContent } from "../lib/universe-landing";
import { ArrowLink, Photo } from "./visuals";

export function ExperienceBanner({ content, actionIcon, className = "" }: {
  content: ExperienceContent;
  actionIcon?: ReactNode;
  className?: string;
}) {
  return (
    <section className={"community " + className} id="comunitate" aria-labelledby="community-title">
      <Photo file={content.image} alt={content.imageAlt} sizes="(max-width: 640px) max(690px, 100vw), 100vw" />
      <div className="shell community-inner">
        <div>
          <p className="eyebrow">{content.eyebrow}</p>
          <h2 id="community-title">{content.heading[0]}<br />{content.heading[1]}</h2>
          <p>{content.description[0]}{content.description[1] && <><br />{content.description[1]}</>}</p>
        </div>
        <ArrowLink href={content.action.href} className="button button-outline">{actionIcon}<span>{content.action.label}</span></ArrowLink>
      </div>
    </section>
  );
}
