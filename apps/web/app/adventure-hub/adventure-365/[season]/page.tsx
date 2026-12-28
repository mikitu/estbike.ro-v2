import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { AdventureSeason } from "../../../../components/adventure/discovery";
import { adventureRead, localAdventurePreview } from "../../../../lib/adventure-hub";
import { EditorialArticleCard } from "../../../../components/editorial/article";
import { loadArticles } from "../../../../lib/editorial/api";
import { EditorialCard } from "../../../../components/editorial";
import { EventRows, HubHero } from "../../../../components/hub/discovery";
import { ProductCarousel } from "../../../../components/product-carousel";
import { ArrowLink, Photo } from "../../../../components/visuals";
import { adventureSeasons, universeHref, universes } from "../../../../lib/adventure";
import { routeDetailSlug } from "../../../../lib/adventure-routes";
import { demoEvents, seasonIntros } from "../../../../lib/editorial/discovery";
import { editorialHref, hubPath, journalPath, seasonPath } from "../../../../lib/editorial/links";
import { asset, discover } from "../../../../lib/home";
import { editorialRepository, filterArticles } from "../../../../lib/repository-editorial";
import { catalogueRepository, toCarouselProduct } from "../../../../lib/shop/repository";
import { categoryHref } from "../../../../lib/shop/types";

const canonicalSeason = cache((slug: string) => adventureRead(client => client.detail("season", slug)));

type Props = { params: Promise<{ season: string }> };

export function generateStaticParams() {
  return adventureSeasons.map(({ slug }) => ({ season: slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { season: slug } = await params;
  const result = await canonicalSeason(slug);
  if (result.data && !result.data.isDemo) return {
    title: result.data.title, description: result.data.summary,
    alternates: { canonical: "/adventure-hub/adventure-365/" + encodeURIComponent(slug) },
  };
  const season = editorialRepository.season(slug);
  if (!season) notFound();
  return {
    title: season.title + " — Adventure 365", description: seasonIntros[season.slug], alternates: { canonical: seasonPath(season.slug) },
    openGraph: { title: season.title + " — Adventure 365", description: seasonIntros[season.slug], locale: "ro_RO", images: [asset(season.image)] },
  };
}

export default async function SeasonPage({ params }: Props) {
  const { season: slug } = await params;
  const result = await canonicalSeason(slug);
  if (result.data && (!result.data.isDemo || localAdventurePreview())) return <AdventureSeason item={result.data}/>;
  const season = editorialRepository.season(slug);
  if (!season) notFound();
  if (localAdventurePreview()) {
    return <main className="hub-shell"><p role="status">Colecția este temporar indisponibilă.</p></main>;
  }
  const recommended = universes.filter(universe => season.universes.some(id => id === universe.slug));
  const published = await loadArticles({ season: season.slug, limit: 4 });
  const destinations = recommended.flatMap(item => editorialRepository.destinations(item.slug).slice(0, 2));
  const products = recommended.flatMap(item => catalogueRepository.all().filter(product => product.isFeatured && product.universeIds.includes(item.slug)).slice(0, recommended.length === 1 ? 5 : 2));
  const events = demoEvents.filter(item => item.season === season.slug);
  return <main className="hub-page hub-listing hub-season" id="continut">
    <HubHero compact title={season.title + " — Adventure 365"} image={season.image} description={seasonIntros[season.slug]} />
    <div className="hub-shell">
      <nav aria-label="Navigare contextuală" className="hub-breadcrumbs">
        <Link href={hubPath}>Adventure Hub</Link><Link href={seasonPath()}>Adventure 365</Link><span aria-current="page">{season.title}</span>
      </nav>
      <nav aria-label="Anotimpuri" className="hub-category-nav">
        {adventureSeasons.map(item => <Link key={item.slug} href={seasonPath(item.slug)} aria-current={item.slug === season.slug ? "page" : undefined}>{item.title}</Link>)}
      </nav>
      <section className="hub-related" aria-label="Universuri recomandate">
        <h2 className="eyebrow">Universuri de sezon</h2>
        <div className="hub-season-universes">{recommended.map(item => <div key={item.slug}><h3><Link href={universeHref(item.slug)}>{item.name}</Link></h3><p>{item.summary}</p><ArrowLink href={categoryHref(undefined, item.slug)}>Vezi echipamentele</ArrowLink></div>)}</div>
      </section>
      <section className="hub-related" aria-label="Articole de sezon">
        <h2 className="eyebrow">De citit în acest sezon</h2>
        <div className="hub-article-grid">
          {published?.items.length ? published.items.map(item => <EditorialArticleCard key={item.id} item={item} />)
            : filterArticles({ season: season.slug }).slice(0, 4).map(article => <EditorialCard key={article.slug} article={article} presentation="journal" />)}
        </div>
        <ArrowLink href={editorialHref(journalPath, { season: season.slug })}>Vezi articolele de sezon</ArrowLink>
      </section>
      <section className="hub-related" aria-label="Idei de destinații">
        <h2 className="eyebrow">Idei de destinații</h2><p>Imagini ilustrative · Accesul și condițiile rămân în verificare</p>
        <div className="hub-article-grid">{destinations.map(item => <Link className="hub-season-destination" key={item.slug} href={discover(routeDetailSlug(item.slug))}>
          <Photo file={item.image} alt={item.imageAlt} sizes="(max-width: 650px) 94vw, 25vw" /><span>{item.title}</span>
        </Link>)}</div>
      </section>
      <section className="hub-related" aria-label="Echipament de sezon"><h2 className="eyebrow">Echipament de sezon</h2><p>Date și imagini demonstrative</p><ProductCarousel items={[...new Map(products.map(item => [item.id, item])).values()].map(toCarouselProduct)} trackId="season-equipment" /></section>
      <section className="hub-related hub-season-events" aria-label="Evenimente demonstrative"><h2 className="eyebrow">Evenimente de sezon</h2><p>Previzualizări fictive</p><EventRows events={events} /></section>
    </div>
  </main>;
}
