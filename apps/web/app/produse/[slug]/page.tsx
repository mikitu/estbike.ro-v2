import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductDetail, ProductInformation } from "../../../components/shop/product-detail";
import { RecentlyViewed, RelatedCarousel } from "../../../components/shop/product-recommendations";
import { universeHref, universes } from "../../../lib/adventure";
import { type RecommendedProduct, catalogueRepository, findBrand, shopCategory, toCarouselProduct } from "../../../lib/shop/repository";
import { categoryHref, productHref, type ShopProduct } from "../../../lib/shop/types";
import { sectionPayload, websitePage } from "../../../lib/website-api";
import { loadArticles } from "../../../lib/editorial/api";
import { articlePath } from "../../../lib/editorial/links";
import "./product.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return catalogueRepository.all().filter(({ isFeatured }) => isFeatured).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const remote = await websitePage(productHref(slug));
  if (remote?.data?.hiddenFromStorefront) notFound();
  const product = sectionPayload<ShopProduct>(remote, "detail") ?? catalogueRepository.getBySlug(slug);
  if (!product) notFound();
  return {
    title: product.name + (product.catalogueOnly ? " · Previzualizare catalog" : " · Produs demonstrativ"),
    description: product.shortDescription,
    alternates: { canonical: productHref(product.slug) },
    robots: { index: false, follow: false },
    openGraph: {
      title: product.name,
      description: product.shortDescription,
      images: product.primaryImage ? [{ url: "/assets/" + product.primaryImage, alt: product.imageAltText }] : [],
    },
  };
}

function recommendationItems(ids: string[], records?: RecommendedProduct[], catalogueOnly?: boolean) {
  const byKey = new Map(records?.flatMap(item => [[item.id, item], [item.slug, item]] as const));
  return ids.flatMap(id => {
    const product = records ? byKey.get(id) : catalogueRepository.getById(id);
    return product ? [toCarouselProduct({ ...product, catalogueOnly: catalogueOnly || product.catalogueOnly })] : [];
  });
}

export default async function ProductPage({ params,searchParams }: Props & {searchParams:Promise<{varianta?:string}>}) {
  const { slug } = await params;
  const remote = await websitePage(productHref(slug));
  if (remote?.data?.hiddenFromStorefront) notFound();
  const imported = sectionPayload<ShopProduct>(remote, "detail");
  const product = imported ?? catalogueRepository.getBySlug(slug);
  if (!product) notFound();
  const variantId = (await searchParams).varianta;
  const reading = imported && /^[0-9a-f-]{36}$/.test(imported.id)
    ? await loadArticles({relatedTo:imported.id,template:"equipment-review",limit:3}) : undefined;
  const recommended=sectionPayload<RecommendedProduct[]>(remote,"recommendation-products");
  const universe = universes.find(({ slug }) => slug === product.universeIds[0]);
  const category = shopCategory(product.categoryId);
  return (
    <main className="shop-detail-page shell" id="continut" data-content-source={imported?"api":"fixture"}>
      <nav className="shop-detail-crumbs" aria-label="Navigare ierarhică">
        <ol>
          <li><Link href="/">Acasă</Link></li>
          {universe && <li><Link href={universeHref(universe.slug)}>{universe.name}</Link></li>}
          {category && <li><Link href={categoryHref(category.id, universe?.slug)}>{category.name}</Link></li>}
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>
      <ProductDetail variantId={variantId} key={variantId} product={product} brand={sectionPayload<{name:string}>(remote,"product-brand")?.name??findBrand(product.brandId)} />
      <ProductInformation product={product} />
      {!!reading?.items.length && <section className="site-panel">
        <h2 className="site-section-title">Din Adventure Hub</h2>
        {reading.items.map(item=><p key={item.id}><Link href={articlePath(item.slug)}>{item.title}</Link></p>)}
      </section>}
      <RelatedCarousel title="Produse similare" items={recommendationItems(product.relatedProductIds,recommended,product.catalogueOnly)} />
      <RelatedCarousel title="Completează-ți echipamentul" items={recommendationItems(product.complementaryProductIds,recommended,product.catalogueOnly)} />
      <RecentlyViewed current={toCarouselProduct(product)} />
    </main>
  );
}
