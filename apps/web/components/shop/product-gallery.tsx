"use client";

import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { useRef, useState } from "react";
import type { ShopImage } from "../../lib/shop/types";
import { Photo } from "../visuals";

export function ProductGallery({ images, name }: { images: readonly ShopImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<number | null>(null);
  const current = images[active] ?? images[0];

  function move(direction: number) {
    setActive((index) => (index + direction + images.length) % images.length);
  }

  function finishSwipe(end: number) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start !== null && Math.abs(start - end) > 42) move(start > end ? 1 : -1);
  }

  return (
    <div className="shop-detail-gallery">
      <div className="shop-detail-thumbnails" role="group" aria-label="Fotografii de produs">
        {images.map((image, index) => (
          <button key={image.src} type="button" aria-pressed={index === active} aria-label={"Fotografia " + (index + 1)}
            onClick={() => setActive(index)}>
            <Photo file={image.src} sizes="90px" />
          </button>
        ))}
      </div>
      <div className="shop-detail-main-image" onTouchStart={(event) => { swipeStart.current = event.touches[0].clientX; }}
        onTouchEnd={(event) => finishSwipe(event.changedTouches[0].clientX)}>
        <Photo file={current.src} alt={current.alt} sizes="(max-width: 780px) 93vw, 46vw" preload={active === 0} />
        <button type="button" aria-label="Mărește fotografia" className="shop-gallery-enlarge" onClick={() => viewer.current?.showModal()}>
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
          {images.length > 1 && <>
            <button type="button" className="shop-gallery-previous" aria-label="Fotografia anterioară" onClick={() => move(-1)}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" className="shop-gallery-next" aria-label="Fotografia următoare" onClick={() => move(1)}><ChevronRight aria-hidden="true" /></button>
          </>}
        </div>
      </dialog>
    </div>
  );
}
