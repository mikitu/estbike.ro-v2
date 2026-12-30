import type { UniverseId, VehicleType } from "../adventure";

export type Availability = "in-stock" | "limited" | "preorder" | "unavailable";

export const availabilityLabels: Record<Availability, string> = {
  "in-stock": "În stoc",
  limited: "Stoc limitat",
  preorder: "Precomandă",
  unavailable: "Indisponibil",
};

export type Compatibility = {
  vehicleType: VehicleType;
  manufacturer: string;
  model: string;
  year: number;
  platform?: string;
  version?: string;
  requiredProductIds?: readonly string[];
} & (
  | { isFictional: true }
  | { isFictional: false; verifiedAt: string; source: string; outcome?: "compatible" | "incompatible" }
);

export type ShopVariant = {
  id: string;
  sku: string;
  supplierSku?: string;
  gtin?: string;
  size?: string;
  sizeLabel?: string;
  colour?: string;
  price: number;
  stockQuantity: number;
  availability: Availability;
  image?: string;
};

export type ShopImage = { src: string; alt: string };
export type ShopReview = { id: string; author: string; rating: number; title: string; text: string; isDemo: true };
export type ShopQuestion = { id: string; question: string; answer: string; isDemo: true };

export type ShopProduct = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brandId: string;
  universeIds: readonly UniverseId[];
  categoryId: string;
  subcategoryId: string;
  shortDescription: string;
  description: string;
  price: number;
  originalPrice?: number;
  currency: "RON";
  vatRate: number;
  stockQuantity: number;
  availability: Availability;
  isNew: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  discountPercentage: number;
  descriptionBanner?: string;
  primaryImage: string;
  galleryImages: ShopImage[];
  variantImages: Record<string, string>;
  imageAltText: string;
  specifications: Record<string, string>;
  attributes: Record<string, string[]>;
  materials: string[];
  colours: string[];
  filterColours?: string[];
  sizes: string[];
  variants: ShopVariant[];
  compatibility: Compatibility[];
  averageRating: number;
  reviewCount: number;
  reviews: ShopReview[];
  questions: ShopQuestion[];
  relatedProductIds: string[];
  complementaryProductIds: string[];
  recommendedProductIds: string[];
  createdAt: string;
  updatedAt: string;
  publicationStatus: "prototype" | "published";
  isDemo: boolean;
  catalogueOnly?: boolean;
  requiresFitCheck?: boolean;
};

export const formatMoney = (bani: number) =>
  new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2, minimumFractionDigits: bani % 100 ? 2 : 0, useGrouping: "always" }).format(bani / 100) + " lei";

export const normalizeSearch = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
export const productHref = (slug: string) => "/produse/" + slug;
export const categoryHref = (category?: string, universe?: UniverseId) =>
  "/echipamente" + (category ? "/" + category : "") + (universe ? "?univers=" + universe : "");
export const offersHref = (universe?: UniverseId) => "/oferte" + (universe ? "?univers=" + universe : "");
