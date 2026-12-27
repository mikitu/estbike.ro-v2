import type { MapMarker } from "./collection";
import { MapAttribution } from "./map-attribution";

import { reliefForPoints, type ReliefRegion } from "./map-geography";

export function findReliefRegion(markers: MapMarker[], lines: number[][][]) {
  return reliefForPoints([...markers.flatMap(marker => marker.point ? [marker.point] : []), ...lines.flat()]);
}

export function RouteRegionMap({ region, markers, lines, label }: {
  region: ReliefRegion; markers: MapMarker[]; lines: number[][][]; label: string;
}) {
  const { west, south, east, north } = region.bounds;
  const width = 480;
  const longitudinalKilometres = (east - west) * 111.32 * Math.cos((north + south) / 2 * Math.PI / 180);
  const height = Math.round(width * (north - south) * 111.32 / longitudinalKilometres);
  const project = ([longitude, latitude]: number[]) => [
    (longitude - west) / (east - west) * width,
    (north - latitude) / (north - south) * height,
  ];
  const scale = Math.round(2 / longitudinalKilometres * width);
  const halo = { paintOrder: "stroke", stroke: "#192318", strokeWidth: 3.6, strokeLinejoin: "round" as const };
  return <svg className="ad-discovery-map-figure" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice"
    role="group" aria-label={label} data-regional-relief>
    <image href={region.image} width={width} height={height} preserveAspectRatio="none"/>
    {region.places.filter(place => !markers.some(marker => marker.title === place.title)).map(({ title, point, terrain }) => {
      const [x, y] = project(point);
      return <g key={title} transform={`translate(${x},${y})`} aria-hidden="true">
        {terrain
          ? <path d="m-9 0 5-8 4 5 3-3 5 6z" fill="none" stroke="#f8f6eb" strokeWidth="1.5"/>
          : <circle r="2.6" fill="#ddd8c4"/>}
        <text x={terrain ? -4 : 6} y={terrain ? -13 : 4} textAnchor={terrain ? "middle" : "start"}
          fontSize={terrain ? 15 : 12} fontWeight="700" fill="#f2f0dd" {...halo}>{title}</text>
      </g>;
    })}
    {lines.map((line, index) => <polyline key={index} points={line.map(project).map(pair => pair.join(",")).join(" ")}
      fill="none" stroke="#ff666d" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"
      style={{ filter: "drop-shadow(0 0 3px #fa1620)" }}/>)}
    {markers.map(({ point, href, id, title }, index) => {
      if (!point) return null;
      const [x, y] = project(point);
      return <a key={id} href={href} aria-label={`Vezi pe hartă ${title}`}>
        <title>{title}</title>
        <g transform={`translate(${x},${y})`}>
          <path d="M0 0Q-8-6-8-12a8 8 0 0 1 16 0Q8-6 0 0Z" fill="#ad161e" stroke="#fff" strokeWidth="1.9"/>
          <circle cy="-12" r="2.4" fill="#fff"/>
          {index === 0 && <text x="13" y="-9" fill="white" fontSize="15" fontWeight="750" {...halo}>{title}</text>}
        </g>
      </a>;
    })}
    <g transform={`translate(21,${height - 78})`} fill="#fff" stroke="#fff" aria-hidden="true">
      <path d={`M0 -4v4h${scale}v-4`} fill="none" strokeWidth="1.2"/>
      <text x={scale / 2} y="-6" textAnchor="middle" fontSize="10" stroke="none">2 km</text>
    </g>
    <g transform="translate(20,26)" fill="#fff" aria-hidden="true">
      <text fontSize="10" textAnchor="middle">N</text><path d="M0 4l4 10-4-2-4 2z"/>
    </g>
  </svg>;
}

export function RouteMapAttribution({ markers, tracks }: { markers: MapMarker[]; tracks: boolean }) {
  const region = findReliefRegion(markers, tracks ? markers.flatMap(marker => marker.route?.geometry.coordinates ?? []) : []);
  return <MapAttribution className="rf-map-attribution" layers={region ? ["copernicus", "openStreetMap"] : ["naturalEarth"]}/>;
}
