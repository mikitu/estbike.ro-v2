import type { Metadata } from "next";
import Link from "next/link";
import { EditorialCard } from "../../../components/editorial";
import { CategoryNavigation, EditorialSearch, HubHero, UniverseNavigation } from "../../../components/hub/discovery";
import { ArrowLink } from "../../../components/visuals";
import { editorialHref, hubPath, journalPath } from "../../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../../lib/editorial/query";
import { websiteListing } from "../../../lib/website-api";
import { filterArticles } from "../../../lib/repository-editorial";

export const metadata: Metadata = {
  title: "Adventure Journal — Articole, ghiduri și povești",
  description: "Toate articolele, ghidurile, poveștile și destinațiile din Adventure Hub.",
  alternates: { canonical: journalPath },
  openGraph: { title: "Adventure Journal", description: "Descoperă biblioteca editorială EST BIKE ADVENTURE.", locale: "ro_RO", images: ["/assets/hero/adventure-hub-hero.webp"] },
};

export default async function JournalPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = editorialQuery(params);
  const remote = await websiteListing<{items: ReturnType<typeof filterArticles>; total: number; totalPages: number;
    query: {page: number}}>(journalPath, params);
  const articles = remote ? [] : filterArticles(query);
  const pageSize = 12;
  const total = remote?.total ?? articles.length;
  const pages = remote?.totalPages ?? Math.max(1, Math.ceil(articles.length / pageSize));
  const page = remote?.query.page ?? Math.min(query.page ?? 1, pages);
  return <main className="hub-page hub-listing" id="continut" data-listing-source={remote?"api":"fixture"}>
    <HubHero compact title="Adventure Journal" description="Articole, review-uri, ghiduri și povești din lumea aventurii." />
    <div className="hub-shell">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href={hubPath}>Adventure Hub</Link><span aria-current="page">Articole</span></nav>
      <UniverseNavigation query={query} path={journalPath} />
      <CategoryNavigation query={query} path={journalPath} />
      <EditorialSearch key={JSON.stringify(query)} query={query} />
      <section aria-labelledby="article-results">
        <h2 id="article-results" className="eyebrow">{query.search ? "Rezultate pentru „" + query.search + "”" : "Toate articolele"}</h2>
        <p className="hub-result-count" role="status">{total} {total === 1 ? "articol" : "articole"} · Conținut demonstrativ</p>
        {total ? <div className="hub-article-grid">
          {(remote?.items ?? articles.slice((page - 1) * pageSize, page * pageSize)).map(article => (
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
