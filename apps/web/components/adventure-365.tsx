import { Leaf, Snowflake, Sun } from "lucide-react";
import { adventureRead, localAdventurePreview, mediaHref } from "../lib/adventure-hub";
import { adventureSeasons } from "../lib/adventure";
import { seasonPath } from "../lib/editorial/links";
import { ArrowLink, Photo } from "./visuals";

function AutumnLeaf() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m4 21 12-13M8 18 4 17l1-4-2-4 5 1 1-5 3 2 4-5 1 5 4 1-3 4 1 3-4 2-1 3-6-2Z" />
    </svg>
  );
}

const seasonIcons = { sprout: Leaf, sun: Sun, leaf: AutumnLeaf, snowflake: Snowflake };

export async function Adventure365() {
  const demo = localAdventurePreview();
  const records = demo ? await adventureRead(client=>client.browse({kind:"season",limit:4})) : undefined;
  return (
    <section className="season-section" id="adventure-365" aria-labelledby="seasons-title">
      <div className="seasons-copy">
        <p className="eyebrow"><a href={seasonPath()}>Adventure 365</a></p>
        <h2 id="seasons-title">Aventura<br /> nu are<br /> <em>extrasezon.</em></h2>
        <p>Echipamente, destinații și experiențe pentru tot anul.</p>
      </div>
      <ul className="season-grid">
        {adventureSeasons.map((season) => {
          const Icon = seasonIcons[season.icon];
          const record = records?.data?.items.find(item=>item.slug===season.slug);
          if (demo && !record) return null;
          return (
            <li key={season.slug}>
              <ArrowLink href={seasonPath(season.slug)} className="season-card">
                <Photo file={season.image} src={record?.hero?mediaHref(record.hero):undefined} alt={record?.hero?.alt??""} sizes="(max-width: 640px) 46vw, (max-width: 900px) 200px, 19vw" />
                <span className="season-card-copy">
                  <strong><Icon aria-hidden="true" />{record?.title.split(" — ")[0]??season.title}</strong>
                  <span>{record?.title.split(" — ")[1]??season.label}</span>
                </span>
              </ArrowLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
