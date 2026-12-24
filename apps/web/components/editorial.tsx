import Link from "next/link";
import { ArrowRight, Clock3, Eye, Route } from "lucide-react";
import { featuredArticles, type Article } from "../lib/home";
import { articlePath, editorialHref, hubPath, type EditorialQuery } from "../lib/editorial/links";
import { adventureRead, localAdventurePreview, mediaHref } from "../lib/adventure-hub";
import type { PublicAdventureCard } from "../../../packages/api-client/adventure";
import type { UniverseId } from "../lib/adventure";
import { ArrowLink, Photo } from "./visuals";

const viewsFormat = new Intl.NumberFormat("ro-RO");

export function EditorialCard({ article, presentation = "preview", query }: {
  article: Article;
  presentation?: "preview" | "journal" | "feature" | "lead";
  query?: EditorialQuery;
}) {
  const preview = presentation === "preview";
  return (
    <article data-editorial={presentation}>
      <Link className="editorial-card" href={editorialHref(articlePath(article.slug), query)}>
        <Photo file={article.image} alt={article.imageAlt} sizes={presentation === "lead" ? "(max-width: 850px) 95vw, 55vw" : "(max-width: 640px) 94vw, (max-width: 1024px) 48vw, 32vw"} />
        <div className="editorial-copy">
          <div className="editorial-card-labels">
            <span className="editorial-badge">{article.category}</span>
            {preview && article.prototype && <span className="editorial-preview">În pregătire</span>}
          </div>
          <h3>{article.title}</h3>
          {presentation === "lead" && <p className="editorial-excerpt">{article.summary}</p>}
          <p className="editorial-meta"><Clock3 size={13} aria-hidden="true" /> {article.minutes} min citire
            {preview && article.gpx && <span className="gpx"><Route size={13} /> GPX la lansare</span>}
            {!preview && <span className="hub-views"><Eye aria-hidden="true" /> {viewsFormat.format(article.views)} vizualizări demo</span>}
          </p>
        </div>
        {!preview && <span className="hub-card-arrow" aria-hidden="true"><ArrowRight /></span>}
      </Link>
    </article>
  );
}

export async function AdventureHub({
  universe,
  title = "Adventure Hub",
  description = "Trasee, ghiduri, review-uri și povești din comunitate.",
  items = featuredArticles,
  browseHref = hubPath,
}: {
  universe?: UniverseId;
  title?: string;
  description?: string;
  items?: readonly Article[];
  browseHref?: string;
}) {
  const demo = localAdventurePreview();
  const records = demo ? await adventureRead(client=>client.browse({kind:"article",universe,limit:4,sort:"featured"})) : undefined;
  return (
    <section className="shell adventure-hub" id="adventure-hub" aria-labelledby="hub-title">
      <div className="section-head">
        <h2 id="hub-title">{title}</h2>
        <p>{description}</p>
        <ArrowLink href={browseHref}>Explorează toate articolele</ArrowLink>
      </div>
      <div className="editorial-grid">
        {demo ? records?.data?.items.map(item=><AdventureEditorialCard key={item.id} item={item} query={{universe}}/>) : items.map(article => <EditorialCard key={article.slug} article={article} />)}
      </div>
    </section>
  );
}

export function AdventureEditorialCard({item,query}:{item:PublicAdventureCard;query?:EditorialQuery}) {
  return <article data-editorial="journal">
    <Link className="editorial-card" href={editorialHref(articlePath(item.slug),query)}>
      {item.hero&&<Photo src={mediaHref(item.hero)} alt={item.hero.alt??""} sizes="(max-width: 640px) 94vw, 32vw"/>}
      <div className="editorial-copy">
        <span className="editorial-badge">{String(item.details.category??"Articol")}</span>
        <h3>{item.title}</h3>
        <p className="editorial-meta"><Clock3 size={13} aria-hidden="true"/>{String(item.details.minutes??"")} min citire</p>
      </div>
      <span className="hub-card-arrow" aria-hidden="true"><ArrowRight/></span>
    </Link>
  </article>;
}
