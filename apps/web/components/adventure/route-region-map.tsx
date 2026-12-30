import type { MapMarker } from "./collection";
import { PlanningArrows } from "./planning-arrows";
import { MapAttribution } from "./map-attribution";

import { colineRelief, reliefForPoints, type ReliefRegion } from "./map-geography";

export function findReliefRegion(markers: MapMarker[], lines: number[][][], planningRelief?: ReliefRegion) {
  // Keep the two village labels clear of the controls, including on wide tablet maps.
  const villages = markers.length === 2 && !lines.length &&
    ["d8f5471a-81cc-5eb1-8f3f-86043c36d52e", "5d6f7606-cd36-56d0-8760-6d8a27145bcd"]
      .every(id => markers.some(marker => marker.id === id));
  return reliefForPoints([...markers.flatMap(marker => marker.point ? [marker.point] : []), ...lines.flat()], planningRelief ?? (villages ? colineRelief : undefined));
}

export function PlanningMapLines({ segments, project }: { segments?: number[][][]; project: (point: number[]) => number[] }) {
  return segments?.map((line, index) => {
    const points = line.map(project).map(pair => pair.join(",")).join(" ");
    return <g key={index} aria-hidden="true" data-planning-line fill="none" pointerEvents="none">
      <polyline points={points} stroke="#1a2019" strokeWidth="5.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
      <polyline points={points} stroke="#ff6269" strokeWidth="3" strokeDasharray="5 4" vectorEffect="non-scaling-stroke"
        strokeLinecap="round" strokeLinejoin="round"/>
    </g>;
  });
}

function fitPlanningMap(points: number[][], width: number, height: number, context = false, loop = false) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const west = Math.min(...xs);
  const east = Math.max(...xs);
  const north = Math.min(...ys);
  const south = Math.max(...ys);
  // Keep the line in the common visible area of landscape and portrait map cards.
  const frameWidth = Math.min(width, Math.max(80, (east - west) * 1.30, (south - north) * (context ? 2.85 : 2.40)));
  const frameHeight = Math.min(height, Math.max(68, (south - north) * (context ? 1.85 : 1.55), (east - west) * 1.08));
  const frameX = Math.max(0, Math.min(width - frameWidth, (west + east - frameWidth) / 2));
  const frameY = Math.max(0, Math.min(height - frameHeight, (north + south - frameHeight) / 2 + frameHeight * (loop ? .045 : context ? .10 : .05)));
  return [frameX, frameY, frameWidth, frameHeight];
}

export function RouteRegionMap({ region, markers, lines, planningSegments, label }: {
  region: ReliefRegion; markers: MapMarker[]; lines: number[][][]; planningSegments?: number[][][]; label: string;
}) {
  const { west, south, east, north } = region.bounds;
  const width = 480;
  const longitudinalKilometres = (east - west) * 111.32 * Math.cos((north + south) / 2 * Math.PI / 180);
  const height = Math.round(width * (north - south) * 111.32 / longitudinalKilometres);
  const project = ([longitude, latitude]: number[]) => [
    (longitude - west) / (east - west) * width,
    (north - latitude) / (north - south) * height,
  ];
  const focus = planningSegments?.length ? planningSegments.flat()
    : !region.showContext && !lines.length && markers.length > 1 ? markers.flatMap(marker => marker.point ? [marker.point] : []) : [];
  const frame = focus.length ? fitPlanningMap(focus.map(project), width, height, region.showContext, !!region.directionIndices) : [0, 0, width, height];
  // Keep the first label clear of the zoom controls, including maps with only landmarks.
  const landmarksOnly = !planningSegments?.length && !lines.length;
  const startOnRight = Boolean(!region.showContext && (landmarksOnly || region.maxScale) && markers[0]?.point &&
    project(markers[0].point)[0] >= frame[0] + frame[2] / 2);
  const labelScale = focus.length ? Math.max(frame[2] / width, frame[3] / height) : 1;
  const scale = Math.round(2 / longitudinalKilometres * width);
  const halo = { paintOrder: "stroke", stroke: "#192318", strokeWidth: 3.6, strokeLinejoin: "round" as const };
  return <svg className="ad-discovery-map-figure" viewBox={frame.join(" ")} preserveAspectRatio="xMidYMid slice"
    role="group" aria-label={label} data-regional-relief>
    <image href={region.image} width={width} height={height} preserveAspectRatio="none"/>
    <PlanningMapLines segments={planningSegments} project={project}/>
    <PlanningArrows line={planningSegments?.[0]} indices={region.directionIndices} project={project} scale={labelScale}/>
    {region.places?.filter(place => !markers.some(marker => marker.title === place.title)).map(({ title, point, terrain, kind }) => {
      const [x, y] = project(point);
      return <g key={title} data-place={title} transform={`translate(${x},${y}) scale(${labelScale})`} aria-hidden="true">
        {terrain
          ? <path d="m-9 0 5-8 4 5 3-3 5 6z" fill="none" stroke="#f8f6eb" strokeWidth="1.5"/>
          : kind !== "water" && <circle r="2.6" fill="#ddd8c4"/>}
        <text x={terrain ? -4 : 6} y={terrain ? -13 : 4} textAnchor={terrain ? "middle" : "start"}
          fontSize={terrain ? 15 : 12} fontWeight="700" fill={kind === "water" ? "#97c8e3" : "#f2f0dd"} {...halo}>{title}</text>
      </g>;
    })}
    {lines.map((line, index) => <polyline key={index} points={line.map(project).map(pair => pair.join(",")).join(" ")}
      fill="none" stroke="#ff666d" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"
      style={{ filter: "drop-shadow(0 0 3px #fa1620)" }}/>)}
    {markers.map(({ point, href, id, title }, index) => {
      if (!point) return null;
      const [x, y] = project(point);
      return <a key={id} data-pin={title} href={href} aria-label={`Vezi pe hartă ${title}`}>
        <title>{title}</title>
        <g transform={`translate(${x},${y}) scale(${labelScale})`}>
          <path d="M0 0Q-8-6-8-12a8 8 0 0 1 16 0Q8-6 0 0Z" fill="#ad161e" stroke="#fff" strokeWidth="1.9"/>
          <circle cy="-12" r="2.4" fill="#fff"/>
          {(index === 0 || (region.showContext && (markers.length === 2 || !!planningSegments?.length))) && <text x={startOnRight ? -12 : 13} textAnchor={startOnRight ? "end" : "start"} y="-9" fill="white" fontSize={startOnRight ? 12 : 15} fontWeight="750" {...halo}>{title}</text>}
        </g>
      </a>;
    })}
    {!focus.length && <>
      <g transform={`translate(21,${height - 78})`} fill="#fff" stroke="#fff" aria-hidden="true">
        <path d={`M0 -4v4h${scale}v-4`} fill="none" strokeWidth="1.2"/>
        <text x={scale / 2} y="-6" textAnchor="middle" fontSize="10" stroke="none">2 km</text>
      </g>
      <g transform="translate(20,26)" fill="#fff" aria-hidden="true">
        <text fontSize="10" textAnchor="middle">N</text><path d="M0 4l4 10-4-2-4 2z"/>
      </g>
    </>}
  </svg>;
}

export function RouteMapAttribution({ markers, tracks, planningSegments, planningRelief }: { markers: MapMarker[]; tracks: boolean; planningSegments?: number[][][]; planningRelief?: ReliefRegion }) {
  const region = findReliefRegion(markers, planningSegments ?? (tracks ? markers.flatMap(marker => marker.route?.geometry.coordinates ?? []) : []), planningRelief);
  return <MapAttribution className="rf-map-attribution" layers={region ? ((region === planningRelief && !region.showContext) || region.demOnly ? ["copernicus", "openStreetMap"] : ["copernicus", "worldCover", "openStreetMap"])
    : planningSegments ? ["naturalEarth", "copernicus90", "openStreetMap"] : ["naturalEarth", "copernicus90"]}/>;
}
