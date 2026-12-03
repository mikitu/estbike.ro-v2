import { products, type Product } from "../lib/home";
import { catalogueRepository } from "../lib/shop/repository";
import { ProductCarousel } from "./product-carousel";

export function AdventurePicks({
  eyebrow = "Adventure Picks",
  description = "Echipamente testate, alese pentru următoarea ta aventură.",
  items = products,
  note = "Date demonstrative",
}: {
  eyebrow?: string;
  description?: string;
  items?: readonly Product[];
  note?: string;
}) {
  return (
    <section className="picks textured" id="adventure-picks" aria-labelledby="picks-title">
      <div className="shell picks-inner">
        <div className="picks-copy">
          <p className="eyebrow">{eyebrow}</p>
          <h2 id="picks-title">Recomandările<br /> noastre</h2>
          <p>{description}</p>
          <small>{note}</small>
        </div>
        <ProductCarousel items={catalogueRepository.picks(items)} />
      </div>
    </section>
  );
}
