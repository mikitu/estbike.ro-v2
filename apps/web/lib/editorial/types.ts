import type { KitSeason } from "../kit/config";
import type { SeasonId, UniverseId } from "../adventure";

export const editorialCategories = {
  Trasee: { id: "trasee", label: "Trasee" },
  Review: { id: "review", label: "Review-uri" },
  Ghid: { id: "ghid", label: "Ghiduri" },
  Povești: { id: "povesti", label: "Povești" },
  Destinații: { id: "destinatii", label: "Destinații" },
} as const;
export type EditorialCategory = keyof typeof editorialCategories;
export type CategoryId = (typeof editorialCategories)[EditorialCategory]["id"];

export interface PreviewArticle {
  image?: string;
  slug: string;
  category: EditorialCategory;
  title: string;
  minutes: number;
  gpx: boolean;
  featured?: boolean;
  prototype?: boolean;
  imageAlt?: string;
  summary: string;
  universes: readonly UniverseId[];
}

export interface ArticleSection {
  id: string;
  title: string;
  text: string;
}

export interface Article extends PreviewArticle {
  image: string;
  imageAlt: string;
  caption: string;
  seasons: readonly SeasonId[];
  tags: readonly string[];
  body: readonly ArticleSection[];
  author: string;
  previewDate: string;
  views: number;
  publicationStatus: "prototype";
  verification: "illustrative";
  relatedProductSlugs: readonly string[];
  relatedDestinationSlugs: readonly string[];
  vehicleDiscovery?: { universe: UniverseId; segment?: string; definitionId?: string };
  equipmentCategory?: string;
  kitConfiguration?: { univers: UniverseId; activitate: string; sezon?: KitSeason };
}

export interface EditorialSeed extends Omit<PreviewArticle, "gpx"> {
  image: string;
  imageAlt: string;
  body: readonly ArticleSection[];
  tags?: readonly string[];
  seasons?: readonly SeasonId[];
  views?: number;
  relatedDestinationSlugs?: readonly string[];
  vehicleDiscovery?: { universe: UniverseId; segment?: string; definitionId?: string };
  equipmentCategory?: string;
  kitConfiguration?: { univers: UniverseId; activitate: string; sezon?: KitSeason };
}
