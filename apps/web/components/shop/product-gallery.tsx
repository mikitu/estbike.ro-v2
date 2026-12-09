"use client";

import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { useRef, useState } from "react";
import type { ShopImage } from "../../lib/shop/types";
import { Photo } from "../visuals";
import "./product-gallery.css";

export function ProductGallery({ images, name, onImage, onFullscreen }: { images: readonly ShopImage[]; name: string; onImage?:()=>void; onFullscreen?:()=>void }) {
  const [active, setActive] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<number | null>(null);
  const current = images[active] ?? images[0];

  function move(direction: number) {
    setActive((index) => (index + direction + images.length) % images.length);
    onImage?.();
  }

  function finishSwipe(end: number) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start !== null && Math.abs(start - end) > 42) move(start > end ? 1 : -1);
  }

  if (!current) return <div className="shop-detail-gallery">Fotografii indisponibile</div>;

  return (
    <div className="shop-detail-gallery">
      <div className="shop-detail-thumbnails" role="group" aria-label="Fotografii de produs" onKeyDown={event => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const index = Array.from(event.currentTarget.children).indexOf(event.target as Element);
        if (index < 0) return;
        const next = (index + (event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1) + images.length) % images.length;
        setActive(next);
        onImage?.();
        (event.currentTarget.children[next] as HTMLElement)?.focus();
      }}>
        {images.map((image, index) => (
          <button key={image.src} type="button" aria-pressed={index === active} aria-label={"Fotografia " + (index + 1)}
            onClick={() => {setActive(index); onImage?.();}}>
            <Photo file={image.src} sizes="90px" />
          </button>
        ))}
      </div>
      <div className="shop-detail-main-image" onTouchStart={(event) => { swipeStart.current = event.touches[0].clientX; }}
        onTouchEnd={(event) => finishSwipe(event.changedTouches[0].clientX)}>
        <Photo file={current.src} alt={current.alt} sizes="(max-width: 780px) 93vw, 46vw" preload={active === 0} />
        <button type="button" aria-label="Mărește fotografia" className="shop-gallery-enlarge" onClick={() => {viewer.current?.showModal(); onFullscreen?.();}}>
          <Maximize2 aria-hidden="true" />
        </button>
      </div>
      <dialog className="shop-gallery-dialog" ref={viewer} aria-label={"Fotografii mărite pentru " + name}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") move(1);
          if (event.key === "ArrowLeft") move(-1);
        }}
        onClick={(event) => { if (event.target === event.currentTarget) viewer.current?.close(); }}>
        <div className="shop-gallery-enlarged" onTouchStart={(event) => { swipeStart.current = event.touches[0].clientX; }}
          onTouchEnd={(event) => finishSwipe(event.changedTouches[0].clientX)}>
          <Photo file={current.src} alt={current.alt} sizes="(max-width: 780px) 96vw, 880px" />
          <button type="button" className="shop-gallery-close" aria-label="Închide fotografia" onClick={() => viewer.current?.close()}><X aria-hidden="true" /></button>
          <span className="shop-gallery-counter" aria-live="polite">{active + 1} / {images.length}</span>
          {images.length > 1 && <>
            <button type="button" className="shop-gallery-previous" aria-label="Fotografia anterioară" onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" className="shop-gallery-next" aria-label="Fotografia următoare" onClick={() => move(1)}><ChevronRight aria-hidden="true" /></button>
          </>}
        </div>
      </dialog>
    </div>
  );
}
