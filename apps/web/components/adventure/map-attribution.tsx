import { Info } from "lucide-react";
import "./map-attribution.css";

const copernicusHref = "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM";

const sources = {
  naturalEarth: {
    label: "Natural Earth",
    href: "https://www.naturalearthdata.com/about/terms-of-use/",
  },
  copernicus: {
    label: "Relief Copernicus GLO-30",
    href: copernicusHref,
  },
  copernicus90: { label: "Relief Copernicus GLO-90", href: copernicusHref },
  worldCover: { label: "© ESA WorldCover 2021", href: "https://esa-worldcover.org/en/data-access" },
  openStreetMap: {
    label: "© OpenStreetMap",
    href: "https://www.openstreetmap.org/copyright",
  },
};

type MapSource = keyof typeof sources;

export function MapAttribution({ layers, className }: { layers: readonly MapSource[]; className?: string }) {
  const resolutions = [
    ...(layers.includes("copernicus90") ? [90] : []),
    ...(layers.includes("copernicus") ? [30] : []),
  ];

  return <div className={["map-attribution", className].filter(Boolean).join(" ")} aria-label="Sursele hărții">
    <span className="map-attribution-links">
      {layers.map((layer, index) => <span key={layer}>
        {index > 0 && <span aria-hidden="true"> · </span>}
        <a href={sources[layer].href} target="_blank" rel="noopener noreferrer">{sources[layer].label}</a>
      </span>)}
    </span>
    {resolutions.length > 0 && <details className="map-attribution-info">
      <summary aria-label="Drepturi și licențe pentru hartă"><Info aria-hidden="true" size={16}/></summary>
      <div className="map-attribution-notice" role="region" aria-label="Note despre licențele hărții" tabIndex={0}>
        <strong>Drepturi și licențe</strong>
        {resolutions.map(resolution => <div key={resolution}>
          <p lang="en">Produced using Copernicus WorldDEM-{resolution} © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
          <p lang="en">The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-{resolution}.</p>
        </div>)}
        <p><a href={copernicusHref + "#licensing-and-citation-guidelines"}
          target="_blank" rel="noopener noreferrer">Licențe și atribuire Copernicus DEM</a></p>
        {layers.includes("worldCover") && <p lang="en">© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.
          {" "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>}
        {layers.includes("openStreetMap") && <p>Repere geografice © colaboratorii OpenStreetMap. <a href={sources.openStreetMap.href}
          target="_blank" rel="noopener noreferrer">Drepturi și licența ODbL</a></p>}
      </div>
    </details>}
  </div>;
}
