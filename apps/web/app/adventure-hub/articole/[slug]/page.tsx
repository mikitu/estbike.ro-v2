import type { Metadata } from "next";
import Link from "next/link";
import { EditorialArticle } from "../../../../components/editorial/article";
import { loadArticle } from "../../../../lib/editorial/api";
import { notFound } from "next/navigation";
import { AdventureArticle } from "../../../../components/adventure/discovery";
import { adventureRead, localAdventurePreview, mediaHref } from "../../../../lib/adventure-hub";
import { EditorialCard } from "../../../../components/editorial";
import { ArticleControls } from "../../../../components/hub/article-controls";
import { ProductCarousel } from "../../../../components/product-carousel";
import { ArrowLink, Photo } from "../../../../components/visuals";
import { universeHref, universes } from "../../../../lib/adventure";
import { routeDetailSlug } from "../../../../lib/adventure-routes";
import { articlePath, editorialHref, hubPath, journalPath } from "../../../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../../../lib/editorial/query";
import { vehicleBrandPath,vehicleLink,vehicleModelPath } from "../../../../lib/vehicles/config";
import { manufacturerContent } from "../../../../lib/vehicles/manufacturers";
import { vehicleRepository } from "../../../../lib/vehicles/data";
import { kitHref } from "../../../../lib/kit/config";
import { asset, discover } from "../../../../lib/home";
import { editorialRepository } from "../../../../lib/repository-editorial";
import { catalogueRepository, toCarouselProduct } from "../../../../lib/shop/repository";
import { categoryHref } from "../../../../lib/shop/types";

type Props = { params: Promise<{ slug: string }>; searchParams: SearchParams };
const formatDate = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: "UTC" });

export function generateStaticParams() {
  return editorialRepository.all().map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const {slug}=await params;
  const {article: published} = await loadArticle(slug);
  if (published) {
    const { document: doc } = published;
    const og = published.media.find(item => item.mediaRef === doc.ogMedia?.mediaRef) ?? published.hero;
    const title = doc.seoTitle ?? doc.title;
    const description = doc.seoDescription ?? doc.summary;
    return {
      title, description, alternates: { canonical: articlePath(published.slug) },
      robots: { index: !published.isDemo, follow: !published.isDemo },
      authors: doc.author ? [{ name: doc.author }] : undefined,
      openGraph: {
        url: articlePath(published.slug), type: "article", title, description, locale: "ro_RO",
        publishedTime: published.publishedAt ?? undefined, modifiedTime: published.updatedAt,
        images: og ? [{ url: og.href, alt: og.alt }] : undefined,
      },
    };
  }
  if (localAdventurePreview()) {
    const demo=await adventureRead(client=>client.detail("article",slug));
    if (demo.data) return {title:demo.data.seoTitle??demo.data.title,description:demo.data.seoDescription??demo.data.summary,
      robots:{index:false,follow:false},openGraph:{images:demo.data.hero?[mediaHref(demo.data.hero)]:[]}};
  }
  const article = editorialRepository.get(slug);
  if (!article) return { title: "Articol Adventure Hub", robots: { index: false, follow: false } };
  return {
    title: article.title, description: article.summary, alternates: { canonical: articlePath(article.slug) },
    openGraph: { type: "article", locale: "ro_RO", title: article.title, description: article.summary, images: [{ url: asset(article.image), alt: article.imageAlt }] },
  };
}

export default async function ArticlePage({ params, searchParams }: Props) {
  const {slug}=await params;
  const { article: published, unavailable } = await loadArticle(slug);
  if (published) {
    const markup = !published.isDemo && published.publishedAt ? {
      "@context": "https://schema.org", "@type": "Article", headline: published.title, description: published.summary,
      datePublished: published.publishedAt, dateModified: published.updatedAt,
      author: published.author ? { "@type": "Organization", name: published.author } : undefined,
      image: published.hero?.href, mainEntityOfPage: articlePath(published.slug),
    } : null;
    return <main>
      {markup && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(markup).replace(/</g,"\\u003c")}}/>}
      <EditorialArticle data={published}/>
    </main>;
  }
  if (localAdventurePreview()) {
    const demo=await adventureRead(client=>client.detail("article",slug));
    if (demo.data) return <AdventureArticle item={demo.data}/>;
    if (demo.unavailable) return <main className="hub-shell"><p role="status">Articolul este temporar indisponibil.</p></main>;
  }
  const article = editorialRepository.get(slug);
  if (!article && unavailable) return <main id="continut" className="shell site-panel">
    <h1>Articol indisponibil momentan</h1><Link href={journalPath}>Înapoi la Articole &amp; Ghiduri</Link>
  </main>;
  if (!article) notFound();
  const selected = editorialQuery(await searchParams).universe;
  const universe = universes.find(item => item.slug === (selected && article.universes.includes(selected) ? selected : article.universes[0]))!;
  const catalogUrl = categoryHref(article.equipmentCategory, universe.slug);
  const cited = article.relatedProductSlugs.flatMap(slug => {
    const product = catalogueRepository.getBySlug(slug);
    return product ? [product] : [];
  });
  const relevant = catalogueRepository.all().filter(item => item.universeIds.includes(universe.slug));
  const recommended = article.equipmentCategory
    ? relevant.filter(item => item.categoryId === article.equipmentCategory)
    : relevant.filter(item => item.isFeatured);
  const equipment = (cited.length ? cited : recommended.slice(0, 4)).map(toCarouselProduct);
  const relatedVehicle = article.vehicleDiscovery?.definitionId ? vehicleRepository.byId(article.vehicleDiscovery.definitionId) : undefined;
  const relatedBrands=vehicleRepository.brands().filter(brand=>brand.id===relatedVehicle?.brand.id||manufacturerContent[brand.id]?.editorialSlugs?.includes(article.slug));
  const related = editorialRepository.related(article);
  const destinations = editorialRepository.destinations(universe.slug).filter(item => article.relatedDestinationSlugs.includes(item.slug));

  return <main id="continut" className="hub-page hub-article">
    <div className="hub-shell">
      <nav className="hub-breadcrumbs" aria-label="Navigare contextuală"><Link href={hubPath}>Adventure Hub</Link><Link href={editorialHref(journalPath, { universe: universe.slug })}>Articole</Link><span aria-current="page">{article.title}</span></nav>
      <header className="hub-article-header">
        <div className="hub-article-badges"><span className="editorial-badge">{article.category}</span><Link href={editorialHref(hubPath, { universe: universe.slug })}>{universe.name}</Link><span>Articol demonstrativ</span></div>
        <h1>{article.title}</h1>
        <p>{article.summary}</p>
        <div className="hub-article-byline">
          <span>{article.author}</span>
          <time dateTime={article.previewDate}>{formatDate.format(new Date(article.previewDate))} · dată demo</time>
          <span>{article.minutes} min citire</span><span>{article.views.toLocaleString("ro-RO")} vizualizări demo</span>
        </div>
        <ArticleControls slug={article.slug} title={article.title} path={articlePath(article.slug)} />
      </header>
      <figure className="hub-article-figure">
        <div><Photo file={article.image} alt={article.imageAlt} sizes="94vw" preload /></div>
        <figcaption>{article.caption}</figcaption>
      </figure>
      <div className="hub-article-columns">
        <article className="hub-article-prose">
          {article.body.map(section => <section key={section.id} id={section.id} aria-labelledby={section.id + "-title"}><h2 id={section.id + "-title"}>{section.title}</h2><p>{section.text}</p></section>)}
          <aside className="hub-empty"><strong>Notă editorială</strong><p>{article.category === "Povești" ? "Poveste fictivă, creată pentru prezentarea Adventure Journal." : "Conținut ilustrativ. Datele despre produse, trasee și destinații necesită verificare înainte de publicare."}</p></aside>
          {destinations.map(item => <figure key={item.slug} className="hub-article-figure hub-article-support">
            <div><Photo file={item.image} alt={item.imageAlt} sizes="(max-width: 640px) 92vw, 640px" /></div>
            <figcaption><ArrowLink href={discover(routeDetailSlug(item.slug))}>{item.title} · fișă ilustrativă</ArrowLink></figcaption>
          </figure>)}
        </article>
        <aside className="hub-article-sidebar">
          <nav aria-label="Cuprins"><h2>Cuprins</h2><ul>{article.body.map(section => <li key={section.id}><a href={"#" + section.id}>{section.title}</a></li>)}</ul></nav>
          {article.vehicleDiscovery && <ArrowLink href={vehicleLink({univers:article.vehicleDiscovery.universe,segment:article.vehicleDiscovery.segment,sursa:"adventure_hub"})}>Explorează modelele din ghid</ArrowLink>}
          {relatedVehicle && <ArrowLink href={vehicleModelPath(relatedVehicle.brand.slug,relatedVehicle.definition.slug)}>Vezi {relatedVehicle.brand.name} {relatedVehicle.definition.model}</ArrowLink>}
          {relatedBrands.map(brand=><ArrowLink key={brand.id} href={vehicleLink({univers:universe.slug,sursa:"adventure_hub"},vehicleBrandPath(brand.slug))}>Explorează marca {brand.name}</ArrowLink>)}
          {article.kitConfiguration && <ArrowLink href={kitHref({ ...article.kitConfiguration, sursa: "adventure_hub" })}>Configurează echipamentul din ghid</ArrowLink>}
          <ArrowLink href={catalogUrl}>Echipamente {universe.shortName}</ArrowLink>
          <Link href={universeHref(universe.slug)}>Universul {universe.name}</Link>
        </aside>
      </div>
      {equipment.length > 0 && <section className="hub-related" aria-label="Echipament recomandat"><h2 className="eyebrow">Echipament recomandat</h2><p>Date și imagini de produs demonstrative</p><ProductCarousel items={equipment} trackId="hub-related-products" /></section>}
      <section className="hub-related" aria-label="Articole conexe"><h2 className="eyebrow">Continuă lectura</h2><div className="hub-article-grid">{related.map(item => <EditorialCard article={item} presentation="journal" key={item.slug} />)}</div></section>
    </div>
  </main>;
}
