import type { MapMarker } from "./collection";

interface ReliefRegion {
  bounds: { west: number; south: number; east: number; north: number };
  image: string;
  places: { title: string; point: [number, number]; terrain?: boolean }[];
}

const reliefRegions: ReliefRegion[] = [
  {
    bounds: { west: 25.135, south: 45.406, east: 25.475, north: 45.584 },
    image: "/assets/adventure/maps/piatra-craiului-relief.webp",
    places: [
      { title: "Piatra Craiului", point: [25.189, 45.540], terrain: true },
      { title: "Măgura", point: [25.29458, 45.52393] },
      { title: "Peștera", point: [25.28732, 45.50878] },
      { title: "Dâmbovicioara", point: [25.217, 45.433] },
    ],
  },
];

export function findReliefRegion(markers: MapMarker[], lines: number[][][]) {
  const points = [...markers.flatMap(marker => marker.point ? [marker.point] : []), ...lines.flat()];
  if (!points.length) return undefined;
  return reliefRegions.find(({ bounds }) => points.every(([longitude, latitude]) =>
    longitude >= bounds.west && longitude <= bounds.east && latitude >= bounds.south && latitude <= bounds.north,
  ));
}

export function RouteRegionMap({ region, markers, lines, label }: {
  region: ReliefRegion; markers: MapMarker[]; lines: number[][][]; label: string;
}) {
  const { west, south, east, north } = region.bounds;
  const width = 480;
  const height = 320;
  const project = ([longitude, latitude]: number[]) => [
    (longitude - west) / (east - west) * width,
    (north - latitude) / (north - south) * height,
  ];
  const longitudinalKilometres = (east - west) * 111.32 * Math.cos((north + south) / 2 * Math.PI / 180);
  const scale = Math.round(2 / longitudinalKilometres * width);
  const halo = { paintOrder: "stroke", stroke: "#192318", strokeWidth: 3.6, strokeLinejoin: "round" as const };
  return <svg className="ad-discovery-map-figure" viewBox={`0 0 ${width} ${height}`}
    role="group" aria-label={label}>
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
    <g transform="translate(21,242)" fill="#fff" stroke="#fff" aria-hidden="true">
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
  return region
    ? <span className="rf-map-attribution">
      <a href="/assets/adventure/maps/credite.txt" target="_blank" rel="noopener noreferrer">Relief Copernicus GLO-30</a>
      {" · "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
    </span>
    : <a className="rf-map-attribution" href="https://www.naturalearthdata.com/about/terms-of-use/"
      target="_blank" rel="noopener noreferrer">Natural Earth</a>;
}
