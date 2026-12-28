import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WebPagination } from "../../../components/pagination";
import { EditorialArticleCard } from "../../../components/editorial/article";
import { articleFilters, loadArticles } from "../../../lib/editorial/api";
import { AdventureEditorialCard, EditorialCard } from "../../../components/editorial";
import { CategoryNavigation, EditorialSearch, HubHero, UniverseNavigation } from "../../../components/hub/discovery";
import { ArrowLink } from "../../../components/visuals";
import { editorialHref, hubPath, journalPath } from "../../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../../lib/editorial/query";
import { adventureRead, localAdventurePreview } from "../../../lib/adventure-hub";
import { editorialCategories } from "../../../lib/editorial/types";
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
  const demo=localAdventurePreview();
  const pageSize=12;
  const requestedPage = Math.min(query.page??1,1000);
  const publishedPage = demo ? undefined : await loadArticles({
    ...articleFilters(query),limit:pageSize,offset:(requestedPage-1)*pageSize,
  });
  const published = publishedPage?.total ? publishedPage : undefined;
  const category=Object.entries(editorialCategories).find(([,value])=>value.id===query.category)?.[0];
  const remoteDemo=demo ? await adventureRead(client=>client.browse({kind:"article",universe:query.universe,
    q:query.search,category,season:query.season,sort:query.sort==="noi"?"updated":"featured",limit:pageSize,
    offset:(requestedPage-1)*pageSize})) : undefined;
  const remote = demo || published ? undefined : await websiteListing<{items: ReturnType<typeof filterArticles>; total: number; totalPages: number;
    query: {page: number}}>(journalPath, params);
  const articles = demo || remote || published ? [] : filterArticles(query);
  const total = published?.total ?? remoteDemo?.data?.total ?? remote?.total ?? articles.length;
  const pages = remote?.totalPages ?? Math.max(1, Math.ceil(total / pageSize));
  if ((demo || published) && requestedPage > pages && (publishedPage || remoteDemo?.data)) {
    redirect(editorialHref(journalPath,{...query,page:pages},"article-results"));
  }
  const page = demo || published ? requestedPage : remote?.query.page ?? Math.min(requestedPage, pages);
  return <main className="hub-page hub-listing" id="continut" data-listing-source={(demo||remote||published)?"api":"fixture"}>
    <HubHero compact title="Adventure Journal" description="Articole, review-uri, ghiduri și povești din lumea aventurii." />
    <div className="hub-shell">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href={hubPath}>Adventure Hub</Link><span aria-current="page">Articole</span></nav>
      <UniverseNavigation query={query} path={journalPath} />
      <CategoryNavigation query={query} path={journalPath} />
      <EditorialSearch key={JSON.stringify(query)} query={query} />
      <section aria-labelledby="article-results">
        <h2 id="article-results" className="eyebrow">{query.search ? "Rezultate pentru „" + query.search + "”" : "Toate articolele"}</h2>
        <p className="hub-result-count" role="status">{total} {total === 1 ? "articol" : "articole"}{!published&&" · Conținut demonstrativ"}</p>
        {demo&&remoteDemo?.unavailable?<p role="status">Articolele sunt temporar indisponibile.</p>:total ? <div className="hub-article-grid">
          {published?published.items.map(item=><EditorialArticleCard key={item.id} item={item}/>):demo?remoteDemo?.data?.items.map(item=><AdventureEditorialCard key={item.id} item={item} query={{universe:query.universe}}/>):(remote?.items ?? articles.slice((page - 1) * pageSize, page * pageSize)).map(article => (
            <EditorialCard key={article.slug} article={article} presentation="journal" query={{ universe: query.universe }} />
          ))}
        </div> : <div className="hub-empty"><p>Niciun articol nu corespunde filtrelor.</p><ArrowLink href={journalPath}>Șterge filtrele</ArrowLink></div>}
        <WebPagination page={page} pageSize={pageSize} total={total} label="Paginare articole"
          href={number=>editorialHref(journalPath,{...query,page:number},"article-results")}/>
      </section>
    </div>
  </main>;
}
