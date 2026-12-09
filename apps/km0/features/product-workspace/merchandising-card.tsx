import { ImageOff } from "lucide-react";
import { MediaImage } from "./media-image";
import { availability, money, type Card } from "./types";

export function MerchandisingCard({ card, site, detailed = false, status = true }: {
  card: Card; site: string; detailed?: boolean; status?: boolean;
}) {
  const reduced = Boolean(card.compareAt && card.price && Number(card.compareAt) > Number(card.price));
  return <div className="merch-card-content">
    <div className="merch-photo">
      {card.image ? <MediaImage src={card.image} site={site} alt="" /> :
        <span className="merch-placeholder"><ImageOff size={22} aria-hidden="true" /><span>Fără imagine</span></span>}
    </div>
    <div className="merch-card-info">
      <strong>{card.name}</strong>
      {detailed && <small>{[card.brand, card.category, card.sku].filter(Boolean).join(" · ")}</small>}
      <span className="merch-price">{money(card.price)} {reduced && <del>{money(card.compareAt)}</del>}</span>
      {status && <div className="merch-badges">
        <small data-published={card.published}>{card.published ? "Publicat" : "Ciornă"}</small>
        {card.demo && <small>Demo</small>}
        {card.availability && <small>{availability[card.availability]}</small>}
      </div>}
    </div>
  </div>;
}
