import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductDetail, ProductInformation } from "../../../components/shop/product-detail";
import { RecentlyViewed, RelatedCarousel } from "../../../components/shop/product-recommendations";
import { universeHref, universes } from "../../../lib/adventure";
import { catalogueRepository, findBrand, shopCategory, toCarouselProduct } from "../../../lib/shop/repository";
import { categoryHref, productHref, type ShopProduct } from "../../../lib/shop/types";
import "./product.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return catalogueRepository.all().filter(({ isFeatured }) => isFeatured).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = catalogueRepository.getBySlug((await params).slug);
  if (!product) notFound();
  return {
    title: product.name + " · Produs demonstrativ",
    description: product.shortDescription,
    alternates: { canonical: productHref(product.slug) },
    robots: { index: false, follow: false },
    openGraph: {
      title: product.name,
      description: product.shortDescription,
      images: [{ url: "/assets/" + product.primaryImage, alt: product.imageAltText }],
    },
  };
}

function recommendationItems(ids: string[]) {
  return ids.map(catalogueRepository.getById).filter((item): item is ShopProduct => Boolean(item)).map(toCarouselProduct);
}

export default async function ProductPage({ params }: Props) {
  const product = catalogueRepository.getBySlug((await params).slug);
  if (!product) notFound();
  const universe = universes.find(({ slug }) => slug === product.universeIds[0]);
  const category = shopCategory(product.categoryId);
  return (
    <main className="shop-detail-page shell" id="continut">
      <nav className="shop-detail-crumbs" aria-label="Navigare ierarhică">
        <ol>
          <li><Link href="/">Acasă</Link></li>
          {universe && <li><Link href={universeHref(universe.slug)}>{universe.name}</Link></li>}
          {category && <li><Link href={categoryHref(category.id, universe?.slug)}>{category.name}</Link></li>}
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>
      <ProductDetail product={product} brand={findBrand(product.brandId)} />
      <ProductInformation product={product} />
      <RelatedCarousel title="Produse similare" items={recommendationItems(product.relatedProductIds)} />
      <RelatedCarousel title="Completează-ți echipamentul" items={recommendationItems(product.complementaryProductIds)} />
      <RecentlyViewed current={toCarouselProduct(product)} />
    </main>
  );
}
