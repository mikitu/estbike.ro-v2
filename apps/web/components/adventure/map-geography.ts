import type { GeoBounds } from "../../lib/adventure-map-types";
import data from "./map-cartography.generated.json";

type PlaceKind = "country" | "region" | "city" | "mountain" | "water" | "park";
export type MapPlace = {
  title: string;
  point: number[];
  kind: PlaceKind;
  minScale: number;
  maxScale?: number;
  priority: number;
  openStreetMap?: boolean;
};

export interface ReliefRegion {
  showContext?: boolean;
  minimumSpanKm?: number;
  demOnly?: boolean;
  directionIndices?: number[];
  bounds: GeoBounds;
  image: string;
  maxScale?: number;
  // Local preview manifests use this shape.
  places?: { title: string; point: [number, number]; terrain?: boolean; kind?: PlaceKind }[];
}

export const nationalOverviewImage = "/assets/adventure/maps/romania-overview-relief.webp";

export const nationalRelief: ReliefRegion = {
  bounds: { west: 19, south: 42, east: 31, north: 49 },
  image: "/assets/adventure/maps/romania-relief.webp",
};

export const regionalReliefs: ReliefRegion[] = [
  {
    bounds: { west: 24.66, south: 47.005, east: 25.18, north: 47.31 },
    image: "/assets/adventure/maps/colibita-relief.webp",
    maxScale: 80,
    places: [
      { title: "Lacul Colibița", point: [24.894, 47.173], kind: "water" },
      { title: "Colibița", point: [24.9155, 47.179] },
      { title: "Mița", point: [24.9416, 47.1658] },
    ],
  },
  { bounds: { west: 24.42, south: 45.02, east: 26.05, north: 46.04 }, image: "/assets/adventure/maps/carpati-relief.webp" },
  { bounds: { west: 22.22, south: 45.92, east: 23.73, north: 47.02 }, image: "/assets/adventure/maps/apuseni-relief.webp" },
  {
    bounds: { west: 28.35, south: 44.65, east: 30.02, north: 45.62 },
    image: "/assets/adventure/maps/delta-relief.webp",
    places: [
      { title: "Chilia Nouă", point: [29.2652788, 45.4409767] },
      { title: "Brațul Chilia", point: [29.2612632, 45.4315401], kind: "water" },
    ],
  },
];

export const colineRelief: ReliefRegion = { bounds: { west: 24.775, south: 46.002, east: 25.375, north: 46.292 }, showContext:true, image: "/assets/adventure/maps/coline-relief.webp" };

const detailReliefs: ReliefRegion[] = [
  { bounds: { west: 22.788, south: 45.438, east: 22.97, north: 45.56 }, showContext:true, image: "/assets/adventure/maps/hateg-relief.webp" },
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
  {
    bounds: { west: 25.282, south: 45.166, east: 25.688, north: 45.435 },
    image: "/assets/adventure/maps/transbucegi-relief.webp",
    places: [
      { title: "Munții Bucegi", point: [25.398, 45.397], terrain: true },
      { title: "Sinaia", point: [25.551, 45.349] },
      { title: "Lacul Bolboci", point: [25.430, 45.360] },
    ],
  },
  {
    bounds: { west: 22.595, south: 46.343, east: 23.075, north: 46.625 },
    image: "/assets/adventure/maps/albac-relief.webp", demOnly: true,
    places: [
      { title: "Pasul Vârtop", point: [22.661824, 46.518762], terrain: true },
      { title: "Arieșeni", point: [22.754381, 46.476776] },
      { title: "Gârda de Sus", point: [22.828465, 46.455705] },
    ],
  },
];

export function reliefForPoints(points: number[][], planned?: ReliefRegion) {
  if (!points.length) return undefined;
  return [...(planned ? [planned] : []), ...detailReliefs, ...regionalReliefs].find(({ bounds }) =>
    points.every(([lon, lat]) => lon >= bounds.west && lon <= bounds.east && lat >= bounds.south && lat <= bounds.north));
}

export const mapPaths = data;

// See the canonical cartographic standard for the source of each manually placed label.
export const mapPlaces: MapPlace[] = [
  ...(data.places as MapPlace[]).map(place => ({
    ...place, title: place.title === "Bucharest" ? "București" : place.title,
  })),
  { title: "Carpații Meridionali", point: [24.05, 45.37], kind: "mountain", minScale: .9, maxScale: 4, priority: 102 },
  { title: "Munții Apuseni", point: [22.75, 46.53], kind: "mountain", minScale: 2.1, priority: 105 },
  { title: "Marea Neagră", point: [29.39, 43.85], kind: "water", minScale: .4, priority: 108 },
  { title: "Parcul Natural Apuseni", point: [22.81, 46.62], kind: "park", minScale: 6, priority: 106 },
  { title: "Câmpeni", point: [23.044, 46.363], kind: "city", minScale: 5, priority: 100, openStreetMap: true },
  { title: "Gârda de Sus", point: [22.822, 46.452], kind: "city", minScale: 8, priority: 100, openStreetMap: true },
  { title: "Dunărea", point: [26.70, 44.06], kind: "water", minScale: 1, priority: 101 },
  { title: "Delta Dunării", point: [29.4042, 45.0223], kind: "park", minScale: 1.2, priority: 107 },
  { title: "Parcul Național Piatra Craiului", point: [25.26667, 45.46667], kind: "park", minScale: 8, priority: 107 },
  { title: "Munții Bucegi", point: [25.398, 45.397], kind: "mountain", minScale: 4, priority: 103 },
  { title: "Piatra Craiului", point: [25.189, 45.540], kind: "mountain", minScale: 4, maxScale: 8, priority: 103 },
  { title: "Lacul Bolboci", point: [25.430, 45.360], kind: "water", minScale: 12, priority: 100, openStreetMap: true },
  { title: "Brațul Chilia", point: [29.2612632, 45.4315401], kind: "water", minScale: 6, priority: 101, openStreetMap: true },
  { title: "Sulina", point: [29.658, 45.156], kind: "city", minScale: 5, priority: 101, openStreetMap: true },
  { title: "Sinaia", point: [25.551, 45.349], kind: "city", minScale: 6, priority: 100, openStreetMap: true },
  { title: "Măgura", point: [25.29458, 45.52393], kind: "city", minScale: 17, priority: 100, openStreetMap: true },
  { title: "Peștera", point: [25.28732, 45.50878], kind: "city", minScale: 17, priority: 100, openStreetMap: true },
  { title: "Dâmbovicioara", point: [25.217, 45.433], kind: "city", minScale: 15, priority: 100, openStreetMap: true },
].sort((a, b) => b.priority - a.priority) as MapPlace[];
