import Link from "next/link";
import { ArrowRight, Bike } from "lucide-react";
import { universes, type UniverseId } from "../../lib/adventure";
import { directoryHref, readDirectoryQuery } from "../../lib/vehicles/directory";
import { directoryResults } from "../../lib/vehicles/directory-results";
import { ManufacturerCard } from "./manufacturer-card";
import "./universe-manufacturers.css";

export function UniverseManufacturers({ universe }: { universe: UniverseId }) {
  const query = readDirectoryQuery({ univers: universe });
  const { results } = directoryResults(query);
  const name = universes.find(item => item.slug === universe)?.shortName;
  if (!results.length || !name) return null;

  const title = universe === "velo" ? "Mărci de biciclete" : "Mărci " + name.toUpperCase();
  const directoryLabel = universe === "velo" ? "Vezi toate mărcile de biciclete" : "Vezi toate mărcile " + name.toUpperCase();
  const titleId = universe + "-manufacturers-title";

  return <section className="universe-manufacturers" aria-labelledby={titleId}>
    <header className="universe-manufacturers-header">
      <h2 id={titleId}>{title}</h2>
      <p>{results.length} {results.length === 1 ? "producător" : "producători"} în showroom</p>
    </header>
    <ul className="universe-manufacturers-grid">
      {results.map(item => <ManufacturerCard key={item.brand.id} item={item} query={query} source="universe_page" />)}
      <li>
        <Link className="universe-manufacturers-directory" href={directoryHref(query)}>
          <Bike aria-hidden="true" />
          <span>{directoryLabel}</span>
          <ArrowRight aria-hidden="true" />
        </Link>
      </li>
    </ul>
  </section>;
}
