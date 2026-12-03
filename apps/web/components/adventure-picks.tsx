import { ProductCarousel } from "./product-carousel";

export function AdventurePicks() {
  return (
    <section className="picks textured" id="adventure-picks" aria-labelledby="picks-title">
      <div className="shell picks-inner">
        <div className="picks-copy">
          <p className="eyebrow">Adventure Picks</p>
          <h2 id="picks-title">Recomandările<br /> noastre</h2>
          <p>Echipamente testate, alese pentru următoarea ta aventură.</p>
          <small>Date demonstrative</small>
        </div>
        <ProductCarousel />
      </div>
    </section>
  );
}
