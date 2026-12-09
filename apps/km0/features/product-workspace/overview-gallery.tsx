import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { MediaImage } from "./media-image";
import { productWorkspaceHref } from "./navigation";
import type { Product, Workspace } from "./types";

const thumbCount = 5;

export function OverviewGallery({ product, data, site }: { product: Product; data: Workspace; site: string }) {
  const [reference, select] = useState<string>();
  const images = [...data.media.filter(item => item.role === "product"), ...data.media.filter(item => item.role === "colour")];
  const index = Math.max(0, images.findIndex(item => item.src === reference));
  const current = images[index];
  const first = Math.floor(index / thumbCount) * thumbCount;
  const otherPhotos = images.length - first - thumbCount;
  function move(direction: number) {
    if (images.length) select(images[(index + direction + images.length) % images.length].src);
  }
  return <section className="pim-card command-gallery" aria-label="Galeria produsului">
    <div className="command-photo" aria-live="polite">
      {current ? <MediaImage key={current.src} src={current.src} site={site} alt={current.alt || product.name} large /> :
        <span className="command-photo-empty"><ImageOff size={28} aria-hidden="true" /> Nicio fotografie asociată</span>}
      {images.length > 1 && <>
        <button type="button" className="command-prev" aria-label="Fotografia anterioară" onClick={() => move(-1)}><ChevronLeft size={17} /></button>
        <button type="button" className="command-next" aria-label="Fotografia următoare" onClick={() => move(1)}><ChevronRight size={17} /></button>
      </>}
    </div>
    {!!images.length && <div className="command-thumbnails" aria-label="Fotografii și variații de culoare">
      {images.slice(first, first + thumbCount).map((item, position) => <button key={item.src} type="button"
        aria-label={"Fotografia " + (first + position + 1) + (item.alt ? " · " + item.alt : "")}
        aria-pressed={item.src === current?.src} onClick={() => select(item.src)}>
        <MediaImage src={item.src} site={site} />
      </button>)}
      {otherPhotos > 0 ? <button type="button" aria-label={`Arată alte ${otherPhotos} fotografii`}
        onClick={() => select(images[first + thumbCount].src)}>+{otherPhotos}</button> :
        first > 0 && <button type="button" aria-label="Primele fotografii" onClick={() => select(images[0].src)}><ChevronLeft size={14} /></button>}
    </div>}
    <Link className="command-inline-link" href={productWorkspaceHref(product.id, "media")}>Gestionează imaginile <ArrowUpRight size={14} /></Link>
  </section>;
}
