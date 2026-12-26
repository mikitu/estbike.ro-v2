"use client";

import { ArrowRight, Circle, Heart, ShieldCheck, ShoppingCart } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { availabilityLabels, formatMoney, productHref, type ShopProduct } from "../../lib/shop/types";
import { vehicleModelPath } from "../../lib/vehicles/config";
import { vehicleRepository } from "../../lib/vehicles/data";
import { serviceHref, requiresFitCheck } from "../../lib/service/config";
import { Photo } from "../visuals";
import { useShop } from "./shop-provider";
import "./catalogue.css";

export function CatalogueRating({ rating, reviews }: { rating: number; reviews: number }) {
  return (
    <span className="catalogue-rating" aria-label={rating.toLocaleString("ro-RO") + " din 5, " + reviews + " recenzii demonstrative"}>
      <span className="catalogue-stars" style={{ "--filled-stars": 20 * rating + "%" } as CSSProperties} aria-hidden="true">★★★★★</span>
      <span aria-hidden="true">({reviews})</span>
    </span>
  );
}

export function ShopProductCard({ product }: { product: ShopProduct }) {
  const { addProduct, isFavorite, toggleFavorite, favoritesReady, ready } = useShop();
  const href = productHref(product.slug);
  const favorite = isFavorite(product.id);
  const badge = product.discountPercentage > 0 ? "−" + product.discountPercentage + "%" : product.isBestseller ? "BESTSELLER" : product.isNew ? "NOU" : null;
  const requiresVariant = product.variants.length > 1 || product.sizes.length > 0 || product.colours.length > 0;
  const available = product.stockQuantity > 0;
  const specialist = requiresFitCheck(product);
  const vehicle = vehicleRepository.byShopProduct(product.id);
  const cartLabel = requiresVariant ? "Alege varianta pentru " : "Adaugă în coș ";
  return (
    <article className="catalogue-card">
      <Link href={href} className="catalogue-card-link">
        <span className="catalogue-card-image">
          {product.primaryImage
            ? <Photo file={product.primaryImage} sizes="(max-width: 639px) 45vw, (max-width: 1000px) 31vw, 20vw" alt={product.imageAltText} />
            : <span className="catalogue-card-image-empty">Fotografie indisponibilă</span>}
        </span>
        <div className="catalogue-card-content">
          <h3>{product.name}</h3>
          {!product.catalogueOnly && <CatalogueRating rating={product.averageRating} reviews={product.reviewCount} />}
          {!product.catalogueOnly && <div className="catalogue-card-price">
            {product.originalPrice && product.originalPrice > product.price ? <s>{formatMoney(product.originalPrice)}</s> : null}
            <strong>{formatMoney(product.price)}</strong>
          </div>}
          <p data-stock={product.availability} className="catalogue-card-stock"><Circle aria-hidden="true" />{product.catalogueOnly ? "Stoc necunoscut" : availabilityLabels[product.availability]}</p>
        </div>
      </Link>
      {badge && <span className="catalogue-card-badge">{badge}</span>}
      <button
        className="catalogue-card-heart"
        type="button"
        aria-label={(favorite ? "Elimină din favorite " : "Adaugă la favorite ") + product.name}
        aria-pressed={favorite}
        onClick={() => toggleFavorite(product.id)}
        disabled={!favoritesReady}
      ><Heart aria-hidden="true" fill={favorite ? "currentColor" : "none"} /></button>
      {!product.catalogueOnly && (vehicle ? (
        <Link href={vehicleModelPath(vehicle.brand.slug,vehicle.definition.slug)} className="catalogue-card-cart" aria-label={"Vezi în showroom "+product.name}><ArrowRight aria-hidden="true" /></Link>
      ) : specialist ? (
        <Link href={serviceHref("compatibilitate", { produs: product.slug })} className="catalogue-card-cart" aria-label={"Verifică compatibilitatea pentru " + product.name}><ShieldCheck aria-hidden="true" /></Link>
      ) : available && (requiresVariant ? (
        <Link href={href} className="catalogue-card-cart" aria-label={cartLabel + product.name}><ShoppingCart aria-hidden="true" /></Link>
      ) : (
        <button
          type="button" className="catalogue-card-cart" aria-label={cartLabel + product.name}
          onClick={() => addProduct(product, product.variants[0])} disabled={!ready}
        ><ShoppingCart aria-hidden="true" /></button>
      )))}
    </article>
  );
}

export function ProductGrid({ products, view = "grid" }: { products: readonly ShopProduct[]; view?: "grid" | "list" }) {
  return <ul className="catalogue-grid" data-view={view}>
    {products.map((product) => <li key={product.id}><ShopProductCard product={product} /></li>)}
  </ul>;
}
