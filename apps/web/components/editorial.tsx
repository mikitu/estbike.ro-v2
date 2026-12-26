import { EditorialArticleCard } from "./editorial/article";
import { loadArticles } from "../lib/editorial/api";
import { journalPath, editorialHref } from "../lib/editorial/links";
import type { UniverseId } from "../lib/adventure";
import { ArrowLink } from "./visuals";

export async function AdventureHub({
  title = "Adventure Hub",
  description = "Ghiduri, review-uri și povești din comunitate.",
  universe,
  browseHref = editorialHref(journalPath,{universe}),
  relatedTo,
  featured = false,
}: {
  title?:string; description?:string; universe?:UniverseId; browseHref?:string; relatedTo?:string; featured?:boolean;
}) {
  const articles = await loadArticles({universe,relatedTo,featured:featured?"true":undefined,limit:3,sort:"featured"});
  if (!articles?.items.length) return null;
  return <section className="shell adventure-hub" aria-label={title}>
    <div className="section-head">
      <h2>{title}</h2><p>{description}</p><ArrowLink href={browseHref}>Explorează toate articolele</ArrowLink>
    </div>
    <div className="editorial-grid">{articles.items.map(item=><EditorialArticleCard item={item} key={item.id}/>)}</div>
  </section>;
}
