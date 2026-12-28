import type { PublicAdventureRecord } from "../../../packages/api-client/adventure";
import { mediaHref, publicRoutePoints } from "./adventure-hub";
import type { GeoBounds } from "./adventure-map-types";

export type DestinationRecord = PublicAdventureRecord;
export type DestinationRelation = NonNullable<DestinationRecord["destinationLinks"]>["routes"][number];

export type DestinationPoint = ReturnType<typeof publicRoutePoints>[number] & { slug?: string; mediaId?: string };

export type DestinationDetails = {
  subtitle?: string;
  county?: string;
  region?: string;
  geographyType?: string;
  nationalPark?: string;
  altitude?: { settlementMeters?: number; minimumMeters?: number; maximumMeters?: number };
  activities?: string[];
  recommendedSeason?: string;
  seasons?: string[];
  regionalStory?: string;
  regionalHighlights?: string[];
  bounds?: GeoBounds;
  heroFocalPoint?: { x: number; y: number };
  featuredMediaId?: string;
  videoMediaId?: string;
  preparation?: { kind: "transport" | "accommodation" | "food" | "park_rules" | "access" | "season"; summary: string; text?: string; url?: string }[];
  highlights?: { kind: "wildlife" | "geology" | "culture" | "landscape" | "history" | "heritage"; title: string; text: string; mediaId?: string }[];
  points?: DestinationPoint[];
  sources?: { label: string; url: string; verifiedOn?: string }[];
  notificationEnabled?: boolean;
};

export function destinationDetails(item: PublicAdventureRecord): DestinationDetails {
  return item.details as DestinationDetails;
}

export function destinationPoints(item: PublicAdventureRecord): DestinationPoint[] {
  return (destinationDetails(item).points ?? []).flatMap(point =>
    point && typeof point.name === "string" ? [point] : [],
  );
}

export function destinationMedia(media: { id: string; reference: string | null }, origin?: string) {
  const path = mediaHref(media);
  return origin && path.startsWith("/assets/") ? new URL(path, origin).href : path;
}
