export type GeoPoint = { longitude: number; latitude: number };
export type MapEntry = {
  id: string; title: string; position: GeoPoint; description?: string; href?: string;
  kind?: "destination" | "route" | "experience"; image?: string; credit?: string; creditHref?: string; pointIndex?: number;
};
export type MapContext = {
  title: string; summary: string; kind: MapEntry["kind"]; href: string; region?: string; discipline?: string;
  image?: { src: string; alt: string };
  metrics: { label: string; value: string; accent?: boolean }[];
  gpx?: { href: string; external?: boolean };
};

export const mapKinds = { destination: "Destinații", route: "Trasee", experience: "Experiențe", event: "Evenimente" } as const;
export type MapKind = keyof typeof mapKinds;

export const mapUniverses = { moto:"MOTO", velo:"VELO", "atv-ssv":"ATV & SSV", snow:"SNOW", marine:"WATER & MARINE" } as const;
