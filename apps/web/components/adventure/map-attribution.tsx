import { Info } from "lucide-react";
import "./map-attribution.css";

const sources = {
  naturalEarth: {
    label: "Natural Earth",
    href: "https://www.naturalearthdata.com/about/terms-of-use/",
  },
  copernicus: {
    label: "Relief Copernicus GLO-30",
    href: "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM",
  },
  worldCover: { label: "© ESA WorldCover 2021", href: "https://esa-worldcover.org/en/data-access" },
  openStreetMap: {
    label: "© OpenStreetMap",
    href: "https://www.openstreetmap.org/copyright",
  },
};

export type MapSource = keyof typeof sources;

export function MapAttribution({ layers, className }: { layers: readonly MapSource[]; className?: string }) {
  const usesCopernicus = layers.includes("copernicus");

  return <div className={["map-attribution", className].filter(Boolean).join(" ")} aria-label="Sursele hărții">
    <span className="map-attribution-links">
      {layers.map((layer, index) => <span key={layer}>
        {index > 0 && <span aria-hidden="true"> · </span>}
        <a href={sources[layer].href} target="_blank" rel="noopener noreferrer">{sources[layer].label}</a>
      </span>)}
    </span>
    {usesCopernicus && <details className="map-attribution-info">
      <summary aria-label="Drepturi și licențe pentru hartă"><Info aria-hidden="true" size={16}/></summary>
      <div className="map-attribution-notice" role="region" aria-label="Note despre licențele hărții" tabIndex={0}>
        <strong>Drepturi și licențe</strong>
        <p lang="en">Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
        <p>Organizațiile responsabile de programul Copernicus, prin lege sau delegare, nu își asumă răspunderea pentru nicio utilizare a Copernicus WorldDEM-30.</p>
        <p><a href="https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf"
          target="_blank" rel="noopener noreferrer">Licența Copernicus WorldDEM-30</a></p>
        {layers.includes("worldCover") && <p>© ESA WorldCover 2021, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>.</p>}
        {layers.includes("openStreetMap") && <p>Repere geografice © colaboratorii OpenStreetMap. <a href={sources.openStreetMap.href}
          target="_blank" rel="noopener noreferrer">Drepturi și licența ODbL</a></p>}
      </div>
    </details>}
  </div>;
}
