import Link from "next/link";
import { categories, shop } from "../lib/home";
import { ArrowLink, Photo } from "./visuals";

export function EquipmentCategories() {
  return (
    <section className="shell equipment" id="echipamente" aria-labelledby="equipment-title">
      <div className="section-head">
        <h2 id="equipment-title">Explorează echipamentul</h2>
        <ArrowLink href={shop + "/echipamente/echipamente.html"}>Vezi toate categoriile</ArrowLink>
      </div>
      <ul className="equipment-grid">
        {categories.map(({ slug, name, href }) => (
          <li key={slug}>
            <Link className="equipment-card" href={href}>
              <span className="equipment-photo"><Photo file={"categories/" + slug + "-hd.webp"} sizes="(max-width: 850px) 120px, 11vw" /></span>
              <span>{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
