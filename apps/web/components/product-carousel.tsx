"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { discover, priceInLei, products } from "../lib/home";
import { Photo } from "./visuals";

export function ProductCarousel() {
  const track = useRef<HTMLUListElement>(null);
  const [offset, setOffset] = useState(0);
  const [firstProduct, setFirstProduct] = useState(0);
  const visibleProducts = [...products.slice(firstProduct), ...products.slice(0, firstProduct)];

  function move(direction: number) {
    const list = track.current;
    if (!list) return;
    const cardWidth = list.firstElementChild?.getBoundingClientRect().width ?? 0;
    const step = cardWidth + Number.parseFloat(getComputedStyle(list).columnGap);
    const max = list.scrollWidth - list.clientWidth;
    if (max <= 2) {
      setFirstProduct((first) => (first + direction + products.length) % products.length);
      return;
    }
    const next = direction > 0 && list.scrollLeft >= max - 2 ? 0 : list.scrollLeft + step * direction;
    list.scrollTo({ left: next, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return (
    <div className="product-carousel">
      <button className="carousel-control prev" type="button" aria-label="Produsele anterioare" aria-controls="product-track" hidden={offset < 4 && firstProduct === 0} onClick={() => move(-1)}><ChevronLeft size={17} /></button>
      <ul className="product-track" id="product-track" ref={track} onScroll={(event) => setOffset(event.currentTarget.scrollLeft)}>
        {visibleProducts.map((product) => (
          <li key={product.slug}>
            <Link className="product-card" href={discover(product.slug)}>
              <span className="product-photo">
                <Photo file={"products/" + product.slug + "-hd.webp"} sizes="(max-width: 850px) 150px, 14vw" />
              </span>
              {product.badge && <span className="product-badge">{product.badge}</span>}
              <span className="product-name">{product.name}</span>
              <span className="product-rating" aria-label={product.rating + " din 5 stele, " + product.reviews + " recenzii demonstrative"}>
                <span className="rating-stars" aria-hidden="true">
                  <span>★★★★★</span><span style={{ width: product.rating * 20 + "%" }}>★★★★★</span>
                </span>{" "}<span aria-hidden="true">({product.reviews})</span>
              </span>
              <strong>{priceInLei(product.price)}</strong>
            </Link>
          </li>
        ))}
      </ul>
      <button className="carousel-control next" type="button" aria-label="Următoarele produse" aria-controls="product-track" onClick={() => move(1)}><ChevronRight size={17} /></button>
    </div>
  );
}
