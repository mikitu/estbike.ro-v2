export interface ReliefRegion {
  bounds: { west: number; south: number; east: number; north: number };
  image: string;
  worldCover?: boolean;
  places: { title: string; point: [number, number]; terrain?: boolean; water?: boolean }[];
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
    image: "/assets/adventure/maps/albac-relief.webp",
    places: [
      { title: "Pasul Vârtop", point: [22.661824, 46.518762], terrain: true },
      { title: "Arieșeni", point: [22.754381, 46.476776] },
      { title: "Gârda de Sus", point: [22.828465, 46.455705] },
    ],
  },
  {
    bounds: { west: 28.35, south: 44.65, east: 30.02, north: 45.62 },
    image: "/assets/adventure/maps/delta-relief.webp",
    worldCover: true,
    places: [
      { title: "Chilia Nouă", point: [29.2652788, 45.4409767] },
      { title: "Brațul Chilia", point: [29.2612632, 45.4315401], water: true },
    ],
  },
];

export function reliefForPoints(points: number[][], planned?: ReliefRegion) {
  if (!points.length) return undefined;
  const contains = ({ bounds }: ReliefRegion) => points.every(([longitude, latitude]) =>
    longitude >= bounds.west && longitude <= bounds.east && latitude >= bounds.south && latitude <= bounds.north);
  return planned && contains(planned) ? planned : reliefRegions.find(contains);
}

export const nationalRelief: ReliefRegion = {
  bounds: { west: 19, south: 42, east: 31, north: 49 },
  image: "/assets/editorial/relief-ro.webp",
  places: [],
};
