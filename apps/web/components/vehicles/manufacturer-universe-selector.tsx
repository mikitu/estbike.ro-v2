import Link from "next/link";
import { ArrowRight, Bike, CarFront, Check, Ship, Snowflake } from "lucide-react";
import { universes, type UniverseId } from "../../lib/adventure";
import type { VehicleEntry } from "../../lib/vehicles/types";
import { Photo } from "../visuals";

const icons = { moto: Bike, velo: Bike, "atv-ssv": CarFront, snow: Snowflake, marine: Ship };

const photos: Readonly<Record<string, Partial<Record<UniverseId, { file: string; alt: string }>>>> = {
  cfmoto: {
    "atv-ssv": { file: "cfmoto-atv.webp", alt: "ATV CFMOTO CForce 1000" },
  },
  polaris: {
    "atv-ssv": { file: "polaris-atv.webp", alt: "ATV Polaris Sportsman 500" },
    snow: { file: "polaris-snow.webp", alt: "Snowmobil Polaris pe zăpadă" },
  },
  yamaha: {
    moto: { file: "yamaha-moto.webp", alt: "Motocicletă Yamaha Ténéré 700" },
    "atv-ssv": { file: "yamaha-atv.webp", alt: "ATV Yamaha Grizzly" },
    marine: { file: "yamaha-marine.webp", alt: "Jet ski Yamaha SuperJet" },
  },
};

type UniverseOption = {
  universe: UniverseId;
  count?: number;
  href: string;
  representative?: VehicleEntry;
};

/** Only display a count for a universe with a known public listing total. */
export function ManufacturerUniverseSelector({ brand, brandId, active, options }: {
  brand: string;
  brandId: string;
  active: UniverseId;
  options: readonly UniverseOption[];
}) {
  if (options.length < 2) return null;

  return (
    <nav className="manufacturer-universes" aria-labelledby="manufacturer-universes-title">
      <h2 id="manufacturer-universes-title">Explorează gama {brand}</h2>
      <ul className="manufacturer-universe-grid">
        {options.map(({ universe, count, href, representative }) => {
          const Icon = icons[universe];
          const current = universe === active;
          const photo = photos[brandId]?.[universe];
          const file = photo ? "vehicles/manufacturer-nav/" + photo.file : representative?.definition.image;
          const alt = photo?.alt ?? (representative ? brand + " " + representative.definition.model : "");
          const name = universes.find(item => item.slug === universe)?.shortName;
          return (
            <li key={universe}>
              <Link className="manufacturer-universe-card" href={href} scroll={false}
                aria-current={current ? "page" : undefined} aria-labelledby={"manufacturer-universe-" + universe}>
                <span className="manufacturer-universe-media">
                  {file ? <Photo file={file} alt={alt} sizes="(max-width: 670px) 128px, 175px" /> : <Icon aria-hidden="true" />}
                </span>
                <span className="manufacturer-universe-copy" id={"manufacturer-universe-" + universe}>
                  <strong>{file && <Icon aria-hidden="true" />}{name}</strong>
                  {count !== undefined && <span>{count} {count === 1 ? "model" : "modele"}</span>}
                </span>
                <span className="manufacturer-universe-action" aria-hidden="true">
                  {current && <Check className="manufacturer-universe-check" />}
                  <ArrowRight />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
