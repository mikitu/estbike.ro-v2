import type { Metadata } from "next";
import Link from "next/link";
import { EditorialArticleCard } from "../../../components/editorial/article";
import { articleFilters, loadArticles } from "../../../lib/editorial/api";
import { CategoryNavigation, EditorialSearch, HubHero, UniverseNavigation } from "../../../components/hub/discovery";
import { ArrowLink } from "../../../components/visuals";
import { editorialHref, hubPath, journalPath } from "../../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../../lib/editorial/query";

export const metadata: Metadata = {
  title: "Adventure Journal — Articole, ghiduri și povești",
  description: "Toate articolele, ghidurile, poveștile și destinațiile din Adventure Hub.",
  alternates: { canonical: journalPath },
  openGraph: { title: "Adventure Journal", description: "Descoperă biblioteca editorială EST BIKE ADVENTURE.", locale: "ro_RO", images: ["/assets/hero/adventure-hub-hero.webp"] },
};

export default async function JournalPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = editorialQuery(params);
  const pageSize = 12;
  const page = Math.min(Math.floor(2147483647 / pageSize), query.page ?? 1);
  const remote = await loadArticles({...articleFilters(query),limit:pageSize,offset:(page-1)*pageSize});
  const total = remote?.total ?? 0;
  const pages = Math.ceil(total/pageSize);
  return <main className="hub-page hub-listing" id="continut" data-listing-source="api">
    <HubHero compact title="Adventure Journal" description="Articole, review-uri, ghiduri și povești din lumea aventurii." />
    <div className="hub-shell">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href={hubPath}>Adventure Hub</Link><span aria-current="page">Articole</span></nav>
      <UniverseNavigation query={query} path={journalPath} />
      <CategoryNavigation query={query} path={journalPath} />
      <EditorialSearch key={JSON.stringify(query)} query={query} />
      <section aria-labelledby="article-results">
        <h2 id="article-results" className="eyebrow">{query.search ? "Rezultate pentru „" + query.search + "”" : "Toate articolele"}</h2>
        <p className="hub-result-count" role="status">{remote ? total + (total === 1 ? " articol" : " articole") : "Biblioteca editorială este temporar indisponibilă."}</p>
        {remote?.items.length ? <div className="hub-article-grid">
          {remote.items.map(article => (
            <EditorialArticleCard key={article.id} item={article} />
          ))}
        </div> : <div className="hub-empty"><p>Niciun articol nu corespunde filtrelor.</p><ArrowLink href={journalPath}>Șterge filtrele</ArrowLink></div>}
        {pages > 1 && <nav className="hub-pagination" aria-label="Paginare articole">
          {Array.from({ length: Math.min(7,pages) }, (_, i) => Math.max(1,Math.min(page-3,pages-6))+i).map(number => (
            <Link key={number} aria-label={"Pagina " + number} aria-current={number === page ? "page" : undefined} href={editorialHref(journalPath, { ...query, page: number }, "article-results")}>{number}</Link>
          ))}
        </nav>}
      </section>
    </div>
  </main>;
}
