import { MapPin } from "lucide-react";
import { discover, stores } from "../lib/home";
import { ArrowLink, Photo } from "./visuals";

export function StoreLocations() {
  return (
    <section className="stores" id="magazine" aria-labelledby="stores-title">
      <div className="shell stores-inner">
        <div className="stores-copy">
          <p className="eyebrow">Vizitează-ne</p>
          <h2 id="stores-title">Te așteptăm<br />în magazinele noastre</h2>
          <p>Consultanță, testare, echipamente<br />și povești bune, față în față.</p>
        </div>
        {stores.map((store) => (
          <article className="store-card" key={store.slug}>
            <div className="store-photo">
              <Photo file={"stores/" + store.slug + "-hd.webp"} sizes="(max-width: 640px) 48vw, 19vw" />
              <span>Imagine conceptuală</span>
            </div>
            <div className="store-copy">
              <h3>{store.name}</h3>
              <p><MapPin size={14} aria-hidden="true" />{store.address}</p>
              <ArrowLink href={discover(store.slug)}>Vezi detalii</ArrowLink>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
