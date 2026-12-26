"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { useId, useRef, useState } from "react";
import { priceInLei, productImage, type Product } from "../lib/home";
import { productHref } from "../lib/shop/types";
import { Photo } from "./visuals";

export function ProductCarousel({ items, trackId = "product-track", verification }: { items: readonly Product[]; trackId?: string | null; verification?: Readonly<Record<string, { href: string; label: string }>> }) {
  const uniqueId = useId();
  const controlId = trackId ?? uniqueId;
  const track = useRef<HTMLUListElement>(null);
  const [offset, setOffset] = useState(0);
  const [firstProduct, setFirstProduct] = useState(0);
  const visibleProducts = [...items.slice(firstProduct), ...items.slice(0, firstProduct)];

  function move(direction: number) {
    const list = track.current;
    if (!list || items.length < 2) return;
    const cardWidth = list.firstElementChild?.getBoundingClientRect().width ?? 0;
    const step = cardWidth + Number.parseFloat(getComputedStyle(list).columnGap);
    const max = list.scrollWidth - list.clientWidth;
    if (max <= 2) {
      setFirstProduct((first) => (first + direction + items.length) % items.length);
      return;
    }
    const next = direction > 0 && list.scrollLeft >= max - 2 ? 0 : list.scrollLeft + step * direction;
    list.scrollTo({ left: next, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return (
    <div className="product-carousel">
      <button className="carousel-control prev" type="button" aria-label="Produsele anterioare" aria-controls={controlId} hidden={offset < 4 && firstProduct === 0} onClick={() => move(-1)}><ChevronLeft size={17} /></button>
      <ul className="product-track" id={controlId} ref={track} onScroll={(event) => setOffset(event.currentTarget.scrollLeft)}>
        {visibleProducts.map((product) => (
          <li key={product.slug} className={verification?.[product.slug] ? "product-with-verification" : undefined}>
            <Link className="product-card" href={productHref(product.slug)}>
              <span className="product-photo">
                {(!product.catalogueOnly || product.image) && <Photo file={productImage(product)} sizes="(max-width: 850px) 150px, 14vw" />}
              </span>
              {product.badge && <span className="product-badge">{product.badge}</span>}
              <span className="product-name">{product.name}</span>
              {product.catalogueOnly ? <span>Stoc necunoscut</span> : <>
                <span className="product-rating" aria-label={product.rating + " din 5 stele, " + product.reviews + " recenzii demonstrative"}>
                  <span className="rating-stars" aria-hidden="true">
                    <span>★★★★★</span><span style={{ width: product.rating * 20 + "%" }}>★★★★★</span>
                  </span>{" "}<span aria-hidden="true">({product.reviews})</span>
                </span>
                <strong>{priceInLei(product.price)}</strong>
              </>}
            </Link>
            {verification?.[product.slug] && <Link className="product-verification" href={verification[product.slug].href} aria-label={verification[product.slug].label + " pentru " + product.name} title={verification[product.slug].label}><ShieldCheck aria-hidden="true" /></Link>}
          </li>
        ))}
      </ul>
      <button className="carousel-control next" type="button" aria-label="Următoarele produse" aria-controls={controlId} onClick={() => move(1)}><ChevronRight size={17} /></button>
    </div>
  );
}
