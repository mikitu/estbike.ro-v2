import { seoOverrides, seoWorkspace, type SeoOverrides } from "./product-seo";
import { publicationWorkspace } from "./product-publication";
import { inventory } from "../inventory/product-inventory";
import { categoryAttribute,filterKey,filterValues } from "./product-attribute-roles";
import { productPrices } from "../pricing/product-prices";
import { z } from "zod";
import { mediaPolicy, mediaSource, mediaUploadPolicy } from "./product-media-policy";
import { canonicalId, label, slug } from "../../core/commercial";
import { specification, specificationInput } from "./specification-attributes";
import { storefrontFields } from "./storefront";
import type { ShopProduct } from "../website/shop-types";

const short = z.string().trim().max(500);
export const image = z.strictObject({
  src: mediaSource,
  alt: short,
  caption: short,
  colours: z.array(label).max(100),
  role: z.enum(["product", "colour", "banner"]),
});
const keys = z.array(z.string().min(1).max(150)).max(100);
const revision = { expectedVersion: z.number().int().positive() };
export const workspacePatch = z.discriminatedUnion("section", [
  z.strictObject({ ...revision, section: z.literal("seo"), overrides: seoOverrides, slug: slug.optional() }),
  z.strictObject({...revision,section:z.literal("filterAttributes"),key:filterKey,values:filterValues}),
  z.strictObject({ ...revision, section: z.literal("specifications"), specifications: z.array(specificationInput).max(150) }),
  z.strictObject({
    ...revision, section: z.literal("variantOption"),
    key: z.enum(["size", "colour"]), from: label, to: label,
  }),
  z.strictObject({ ...revision, section: z.literal("media"), media: z.array(image).max(mediaUploadPolicy.maxAssets) }),
  z.strictObject({
    ...revision,
    section: z.literal("relations"),
    relatedProductIds: keys,
    complementaryProductIds: keys,
  }),
  z.strictObject({
    ...revision,
    section: z.literal("identity"),
    sku: z.string().trim().max(100).optional(),
    manufacturerPartNumber: z.string().trim().max(120).optional(),
    subcategory: z.string().trim().max(120).optional(),
    name: label,
    brandId: canonicalId.nullable(),
    categoryId: canonicalId,
    description: z.string().max(4000),
    shortDescription: z.string().max(1000),
    storefront: storefrontFields,
  }),
]);
export type Gallery = z.infer<typeof image>[];
export type Presentation = {
  seo?: SeoOverrides;
  media?: Gallery;
  banner?: string;
  manufacturerPartNumber?: string;
  subcategory?: string;
  shortDescription?: string;
  relatedProductIds?: string[];
  complementaryProductIds?: string[];
};
export const card = z.object({
  key: z.string(),
  id: canonicalId,
  slug: z.string(),
  name: z.string(),
  sku: z.string().nullable(),
  brand: z.string().nullable(),
  category: z.string(),
  subcategory: z.string().nullable(),
  image: z.string().nullable(),
  price: z.string().nullable(),
  compareAt: z.string().nullable(),
  availability: z.enum(["in-stock", "limited", "preorder", "unavailable"]).nullable(),
  demoRecommendation: z.boolean(),
  websitePath: z.string().nullable(),
  published: z.boolean(),
  demo: z.boolean(),
});
export const workspace = z.object({
  version: z.number().int(),
  selfKey: z.string(),
  seo: seoWorkspace,
  publication: publicationWorkspace,
  manufacturerPartNumber: z.string(),
  subcategory: z.string(),
  compatibility: z.array(
    z.object({
      sku: z.string(),
      vehicle: z.string(),
      verdict: z.enum(["compatible", "incompatible", "unknown"]),
    }),
  ),
  pricing: productPrices.nullable(),
  prices: z.array(z.object({ id: z.string(), price: z.string(), reference: z.string().nullable() })),
  shortDescription: z.string(),
  media: z.array(image),
  specifications: z.array(specification),
  categoryAttributes: z.array(categoryAttribute),
  related: z.array(card),
  complementary: z.array(card),
  count: z.number(),
  rating: z.number().nullable(),
  questions: z.array(z.object({ question: z.string(), answer: z.string() })),
  reviews: z.array(z.object({ title: z.string(), text: z.string(), rating: z.number() })),
  inventory: inventory.nullable(),
  stock: z.array(z.object({ sku: z.string(), location: z.string(), quantity: z.number() })),
  history: z.array(z.object({ action: z.string(), actor: z.string(), at: z.string() })),
  preview: z.boolean(),
  upload: z.boolean(),
  uploadPolicy: mediaPolicy,
  uploads: z.array(z.object({ src: z.string(), width: z.number(), height: z.number(), bytes: z.number(), filename: z.string() })),
});
export function gallery(p?: Partial<ShopProduct>, edits: Presentation = {}): Gallery {
  if (edits.media) return edits.media;
  const images = new Map<string, string>();
  if (p?.primaryImage) images.set(p.primaryImage, p.imageAltText ?? "");
  for (const item of p?.galleryImages ?? []) images.set(item.src, item.alt);
  for (const src of Object.values(p?.variantImages ?? {})) if (!images.has(src)) images.set(src, "");
  const banner = edits.banner ?? p?.descriptionBanner;
  if (banner) images.set(banner, "");
  return [...images].map(([src, alt]) => ({
    src,
    alt,
    caption: "",
    role:
      src === banner
        ? "banner"
        : src === p?.primaryImage || p?.galleryImages?.some((i) => i.src === src)
          ? "product"
          : "colour",
    colours: Object.entries(p?.variantImages ?? {})
      .filter(([, file]) => file === src)
      .map(([colour]) => colour),
  }));
}
export function projectPresentation(
  product: ShopProduct,
  edits: Presentation,
  description: string | null,
): ShopProduct {
  const result = {
    ...product,
    subcategoryId: edits.subcategory ?? product.subcategoryId,
    description: description ?? product.description,
    shortDescription: edits.shortDescription ?? product.shortDescription,
    relatedProductIds: edits.relatedProductIds ?? product.relatedProductIds,
    complementaryProductIds: edits.complementaryProductIds ?? product.complementaryProductIds,
    descriptionBanner: edits.banner ?? product.descriptionBanner,
  };
  if (edits.media) {
    const photos = edits.media.filter((i) => i.role === "product");
    result.descriptionBanner = edits.media.find((i) => i.role === "banner")?.src;
    result.primaryImage = photos[0]?.src ?? "";
    result.imageAltText = photos[0]?.alt ?? "";
    result.galleryImages = photos.map(({ src, alt }) => ({ src, alt }));
    result.variantImages = Object.fromEntries(
      edits.media.filter((i) => i.role !== "banner").flatMap((i) => i.colours.map((c) => [c, i.src])),
    );
  }
  return result;
}
