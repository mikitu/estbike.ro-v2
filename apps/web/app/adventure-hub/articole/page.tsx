import type { Metadata } from "next";
import Link from "next/link";
import { EditorialCard } from "../../../components/editorial";
import { CategoryNavigation, EditorialSearch, HubHero, UniverseNavigation } from "../../../components/hub/discovery";
import { ArrowLink } from "../../../components/visuals";
import { editorialHref, hubPath, journalPath } from "../../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../../lib/editorial/query";
import { filterArticles } from "../../../lib/repository-editorial";

export const metadata: Metadata = {
  title: "Adventure Journal — Articole, ghiduri și povești",
  description: "Toate articolele, ghidurile, poveștile și destinațiile din Adventure Hub.",
  alternates: { canonical: journalPath },
  openGraph: { title: "Adventure Journal", description: "Descoperă biblioteca editorială EST BIKE ADVENTURE.", locale: "ro_RO", images: ["/assets/hero/adventure-hub-hero.webp"] },
};

export default async function JournalPage({ searchParams }: { searchParams: SearchParams }) {
  const query = editorialQuery(await searchParams);
  const articles = filterArticles(query);
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(articles.length / pageSize));
  const page = Math.min(query.page ?? 1, pages);
  return <main className="hub-page hub-listing" id="continut">
    <HubHero compact title="Adventure Journal" description="Articole, review-uri, ghiduri și povești din lumea aventurii." />
    <div className="hub-shell">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href={hubPath}>Adventure Hub</Link><span aria-current="page">Articole</span></nav>
      <UniverseNavigation query={query} path={journalPath} />
      <CategoryNavigation query={query} path={journalPath} />
      <EditorialSearch key={JSON.stringify(query)} query={query} />
      <section aria-labelledby="article-results">
        <h2 id="article-results" className="eyebrow">{query.search ? "Rezultate pentru „" + query.search + "”" : "Toate articolele"}</h2>
        <p className="hub-result-count" role="status">{articles.length} {articles.length === 1 ? "articol" : "articole"} · Conținut demonstrativ</p>
        {articles.length ? <div className="hub-article-grid">
          {articles.slice((page - 1) * pageSize, page * pageSize).map(article => (
            <EditorialCard key={article.slug} article={article} presentation="journal" query={{ universe: query.universe }} />
          ))}
        </div> : <div className="hub-empty"><p>Niciun articol nu corespunde filtrelor.</p><ArrowLink href={journalPath}>Șterge filtrele</ArrowLink></div>}
        {pages > 1 && <nav className="hub-pagination" aria-label="Paginare articole">
          {Array.from({ length: pages }, (_, i) => i + 1).map(number => (
            <Link key={number} aria-label={"Pagina " + number} aria-current={number === page ? "page" : undefined} href={editorialHref(journalPath, { ...query, page: number }, "article-results")}>{number}</Link>
          ))}
        </nav>}
      </section>
    </div>
  </main>;
}
