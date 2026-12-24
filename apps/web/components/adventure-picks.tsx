import { products, type Product } from "../lib/home";
import { catalogueRepository } from "../lib/shop/repository";
import { websitePage } from "../lib/website-api";
import { ProductCarousel } from "./product-carousel";

export async function AdventurePicks({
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
  const visibility = process.env.NODE_ENV === "development"
    ? await websitePage("/catalogue/demo-visibility")
    : undefined;
  const hidden = new Set(visibility?.data?.hiddenProductSlugs);
  const visibleItems = items.filter(({ slug }) => !hidden.has(slug));
  if (!visibleItems.length) return null;

  return (
    <section className="picks textured" id="adventure-picks" aria-labelledby="picks-title">
      <div className="shell picks-inner">
        <div className="picks-copy">
          <p className="eyebrow">{eyebrow}</p>
          <h2 id="picks-title">Recomandările<br /> noastre</h2>
          <p>{description}</p>
          <small>{note}</small>
        </div>
        <ProductCarousel items={catalogueRepository.picks(visibleItems)} />
      </div>
    </section>
  );
}
