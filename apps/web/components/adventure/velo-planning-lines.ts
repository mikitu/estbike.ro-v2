import { readFileSync } from "node:fs";
import { join } from "node:path";
import colibitaCoordinates from "./colibita-planning-line.json";
import tarnaveCoordinates from "./tarnave-planning-line.json";
import clisuraCoordinates from "./clisura-planning-line.json";
import ciucasCoordinates from "./ciucas-planning-line.json";
import cicloturCoordinates from "./ciclotur-planning-line.json";
import bucovinaCoordinates from "./bucovina-planning-line.json";
import sinaiaCoordinates from "./sinaia-planning-line.json";
import babadagCoordinates from "./babadag-planning-line.json";
import brasovCoordinates from "./brasov-planning-line.json";
import brebCoordinates from "./breb-planning-line.json";
import transalpinaCoordinates from "./transalpina-planning-line.json";
import type { ReliefRegion } from "./map-geography";

type Point = [number, number];

export type VeloPlanningLine = {
  coordinates: number[][];
  segments?: number[][][];
  stops?: { name: string; coordinates: Point }[];
  distanceMeters?: number;
  surfaces?: string[];
  notes?: string[];
  mapKind?: "loop" | "point_to_point" | "out_and_back";
};

// These registries belong to the development preview and are never loaded in production.
function findPreviewEntry<T>(slug: string, file: string): T | undefined {
  if (process.env.NODE_ENV !== "development") return;
  try {
    const records: Record<string, T> = JSON.parse(readFileSync(file, "utf8"));
    return Object.hasOwn(records, slug) ? records[slug] : undefined;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
}

// Approved planning overlays only. Navigation, GPX and profiles stay with the API.
const regionalPlans = new Map<string, { line: VeloPlanningLine; relief: ReliefRegion }>([
  ["prin-padurile-si-dealurile-brasovului", {
    line: {
      coordinates: brasovCoordinates, mapKind: "out_and_back",
      stops: [{ name: "Pietrele lui Solomon", coordinates: [brasovCoordinates[0][0], brasovCoordinates[0][1]] }],
    },
    relief: {
      bounds: { west: 25.467, south: 45.558, east: 25.673, north: 45.676 },
      image: "/assets/adventure/maps/brasov-relief.webp", maxScale: 130,
    },
  }],
  ["maramures-drumuri-si-sate", {
    line: { coordinates: brebCoordinates, mapKind: "loop" },
    relief: { bounds: { west: 23.48, south: 47.554, east: 24.256, north: 47.986 }, image: "/assets/adventure/maps/breb-relief.webp" },
  }],
  ["transalpina-pe-doua-roti", {
    line: { coordinates: transalpinaCoordinates, mapKind: "out_and_back" },
    relief: { bounds: { west: 23.315, south: 45.019, east: 24.056, north: 45.451 }, image: "/assets/adventure/maps/transalpina-relief.webp" },
  }],
  ["printre-padurile-bucovinei", {
    line: { coordinates: bucovinaCoordinates, mapKind: "out_and_back" },
    relief: { bounds: { west: 25.721, south: 47.431, east: 26.028, north: 47.611 }, image: "/assets/adventure/maps/bucovina-relief.webp" },
  }],
  ["valea-prahovei-pe-doua-roti", {
    line: { coordinates: sinaiaCoordinates, mapKind: "loop" },
    relief: { bounds: { west: 25.395, south: 45.257, east: 25.69, north: 45.438 }, image: "/assets/adventure/maps/sinaia-relief.webp" },
  }],
  ["colinele-dobrogei", {
    line: { coordinates: babadagCoordinates, mapKind: "loop" },
    relief: { bounds: { west: 28.484, south: 44.769, east: 28.776, north: 44.982 }, image: "/assets/adventure/maps/babadag-relief.webp" },
  }],
]);

const publicCiucasLine: VeloPlanningLine = {
  coordinates: ciucasCoordinates,
  mapKind: "out_and_back",
};

const publicCicloturLine: VeloPlanningLine = {
  coordinates: cicloturCoordinates,
  mapKind: "out_and_back",
};

export function getVeloPlanningLine(slug: string): VeloPlanningLine | undefined {
  if (slug === "ocolul-lacului-colibita") return {
    coordinates: colibitaCoordinates,
    mapKind: "loop",
    stops: [{ name: "Barajul Colibița", coordinates: [24.876772, 47.164119] }],
  };
  if (slug === "o-zi-pe-dealurile-tarnavelor") {
    return { coordinates: tarnaveCoordinates, mapKind: "out_and_back" };
  }
  if (slug === "clisura-dunarii") {
    return {
      coordinates: clisuraCoordinates,
      mapKind: "out_and_back",
      stops: [{ name: "Start", coordinates: [clisuraCoordinates[0][0], clisuraCoordinates[0][1]] }],
    };
  }
  if (slug === "pe-sub-crestele-ciucasului") return publicCiucasLine;
  if (slug === "cicloturul-apusenilor") return publicCicloturLine;
  // The official Piatra Craiului concept has its own published GPX link and a landmarks-only preview.
  if (slug === "piatra-craiului-mtb") return undefined;
  return regionalPlans.get(slug)?.line ?? findPreviewEntry<VeloPlanningLine>(slug,
    process.env.ESTBIKE_VELO_MAP_PREVIEW_FILE ?? join(process.cwd(), ".next", "velo-planning-lines.json"));
}

export function getVeloPlanningRelief(slug: string): ReliefRegion | undefined {
  if (slug === "o-zi-pe-dealurile-tarnavelor") return {
    bounds: { west: 24.842, south: 46.065, east: 25.141, north: 46.246 },
    image: "/assets/adventure/maps/tarnave-relief.webp",
    places: [
      { title: "Cloașterf", point: [24.992092, 46.143798] },
      { title: "Criț", point: [25.02025, 46.121997] },
    ],
  };
  if (slug === "clisura-dunarii") return {
    bounds: { west: 22.039, south: 44.461, east: 22.609, north: 44.893 },
    image: "/assets/adventure/maps/clisura-relief.webp",
  };
  if (slug === "pe-sub-crestele-ciucasului") return {
    bounds: { west: 25.605, south: 45.226, east: 26.349, north: 45.658 },
    image: "/assets/adventure/maps/ciucas-relief.webp",
  };
  return regionalPlans.get(slug)?.relief ?? findPreviewEntry<ReliefRegion>(slug,
    process.env.ESTBIKE_VELO_MAP_RELIEF_FILE ?? join(process.cwd(), ".next", "velo-planning-relief.json"));
}
