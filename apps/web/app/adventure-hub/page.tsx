import type { Metadata } from "next";
import { Adventure365 } from "../../components/adventure-365";
import { EditorialCard } from "../../components/editorial";
import { AdventureClubBanner, AdventureMapPreview, CategoryNavigation, HubHero, RideTogetherPreview, UniverseNavigation } from "../../components/hub/discovery";
import { ArrowLink } from "../../components/visuals";
import { editorialHref, hubPath, journalPath } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { editorialRepository } from "../../lib/repository-editorial";

const title = "Adventure Hub — Articole, destinații și experiențe";
const description = "Explorează ghiduri, povești, destinații și experiențe din cele cinci universuri EST BIKE ADVENTURE.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: hubPath },
  openGraph: { title, description, locale: "ro_RO", images: ["/assets/hero/adventure-hub-hero.webp"] },
};

export default async function AdventureHubPage({ searchParams }: { searchParams: SearchParams }) {
  const query = editorialQuery(await searchParams);
  const featured = editorialRepository.featured(query.universe);
  const journal = editorialRepository.journal(query);
  return <main id="continut" className="hub-page">
    <HubHero />
    <div className="hub-shell">
      <UniverseNavigation query={query} />
      <section aria-label="Articole recomandate" className="hub-featured">
        {featured.map((article, index) => <EditorialCard key={article.slug} article={article} presentation={index === 0 ? "lead" : "feature"} query={{ universe: query.universe }} />)}
      </section>
    </div>
    <Adventure365 />
    <div className="hub-shell">
      <section className="hub-journal" id="journal" aria-labelledby="journal-title">
        <div className="hub-journal-head">
          <div><h2 className="eyebrow" id="journal-title">Adventure Journal</h2><p>Articole, review-uri, ghiduri și povești din lumea aventurii.</p></div>
          <CategoryNavigation query={query} />
          <ArrowLink href={editorialHref(journalPath, { universe: query.universe, category: query.category })}>Vezi toate articolele</ArrowLink>
        </div>
        {journal.length ? <div className="hub-article-grid">
          {journal.map(article => <EditorialCard key={article.slug} article={article} presentation="journal" query={{ universe: query.universe }} />)}
        </div> : <div className="hub-empty"><p>Nu sunt articole în această selecție.</p><ArrowLink href={editorialHref(hubPath, { universe: query.universe }, "journal")}>Vezi toate categoriile</ArrowLink></div>}
      </section>
      <div className="hub-panels">
        <AdventureMapPreview universe={query.universe} destinations={editorialRepository.destinations(query.universe)} />
        <RideTogetherPreview universe={query.universe} />
      </div>
    </div>
    <AdventureClubBanner universe={query.universe} />
  </main>;
}
