import { universes, type UniverseId } from "../adventure";
import { atvProducts, marineProducts, motoIntercom, products, productImage, snowProducts, veloProducts, type Product } from "../home";
import { brandSlug, catalogueHeroImage, categoryImages, fictionalVehicles, findBrand, shopBrands, shopCategories, shopCategory, universeProfiles } from "./catalogue-data";
import { normalizeSearch, type Availability, type ShopProduct, type ShopVariant } from "./types";

export { catalogueHeroImage, findBrand, shopBrands, shopCategories, shopCategory };

const catalogueVersion = "2026-11-22";
const modelNames = ["Traverse", "Ridge", "Pulse", "Terra", "Summit", "Crosswind", "Vector", "Atlas", "Route", "Horizon", "Crest", "Roam"];
const colourNames = ["Negru", "Grafit", "Negru / Portocaliu", "Gri", "Alb / Negru", "Albastru"];
const commanderColours = [
  ["Negru / Portocaliu", "products/airoh-commander-2.webp"],
  ["Alb / Negru", "products/shop-commander-2-white.webp"],
  ["Negru / Albastru", "products/shop-commander-2-blue.webp"],
  ["Negru / Roșu", "products/shop-commander-2-red.webp"],
] as const;

const helmetModels = [
  { slug: "airoh-commander-2", name: "Airoh Commander 2 Adventure Helmet", brand: "Airoh", price: 1399, rating: 5, reviews: 182, badge: "BESTSELLER", image: "products/airoh-commander-2.webp" },
  { slug: "shoei-hornet-adv", name: "Shoei Hornet ADV Adventure", brand: "Shoei", price: 2599, rating: 4.5, reviews: 96, badge: "NOU", image: "products/shop-shoei-hornet-white.webp" },
  { slug: "klim-krios-pro", name: "Klim Krios Pro Carbon", brand: "Klim", price: 2804, rating: 4.5, reviews: 64, badge: "−15%", image: "products/shop-klim-krios-pro.webp" },
  { slug: "bell-mx9-adventure", name: "Bell MX-9 Adventure MIPS", brand: "Bell", price: 1149, rating: 4.5, reviews: 47, image: "products/shop-bell-mx9-adventure.webp" },
  { slug: "ls2-explorer-carbon", name: "LS2 Explorer Carbon", brand: "LS2", price: 1709, rating: 4.5, reviews: 73, badge: "−10%", image: "products/shop-ls2-explorer-carbon.webp" },
  { slug: "hjc-rpha71-adventure", name: "HJC RPHA 71 Adventure", brand: "HJC", price: 2199, rating: 4.5, reviews: 58, image: "products/shop-hjc-rpha71-adventure.webp" },
  { slug: "schuberth-e2", name: "Schuberth E2 Adventure", brand: "Schuberth", price: 3799, rating: 4.5, reviews: 41, image: "products/shop-schuberth-e2.webp" },
  { slug: "airoh-aviator-orange", name: "Airoh Aviator 3 Off-Road", brand: "Airoh", price: 1899, rating: 4.5, reviews: 102, image: "products/shop-airoh-aviator-orange.webp" },
] as const;

const motoHelmetImages = [
  ["Negru / Portocaliu", "products/airoh-commander-2.webp"],
  ["Alb / Albastru", "products/shop-shoei-hornet-white.webp"],
  ["Negru / Roșu", "products/shop-klim-krios-pro.webp"],
  ["Negru / Galben", "products/shop-bell-mx9-adventure.webp"],
  ["Negru", "products/shop-hjc-rpha71-adventure.webp"],
  ["Alb / Negru", "products/shop-schuberth-e2.webp"],
  ["Alb / Portocaliu", "products/shop-airoh-aviator-orange.webp"],
] as const;

const commerceImages: Record<string, string> = {
  "klim-dakar-pro": "products/shop-klim-dakar-pro-orange.webp",
};

const seedGroups = [products, [motoIntercom], veloProducts, atvProducts, snowProducts, marineProducts] as const;
const productCategoryBySlug: Record<string, string> = {
  "shoei-hornet-adv": "casti",
  "revit-sand-4-h2o": "imbracaminte",
  "sidi-adventure-2": "incaltaminte",
  "kriega-r30": "bagaje",
  "trek-fuel-ex-8": "biciclete",
  "cardo-packtalk-edge": "accesorii",
  "garmin-edge-840": "accesorii",
  "castelli-endurance-jersey": "imbracaminte",
  "shimano-xc7": "incaltaminte",
  "evoc-trail-pro-16": "rucsacuri",
  "lezyne-pro-drive-1600": "iluminare",
  "airoh-commander-2": "casti",
  "klim-dakar-pro": "imbracaminte",
  "warn-vrx-45": "trolii",
  "givi-trekker-outback-58l": "bagaje",
  "rigid-sr-series-20": "iluminare",
  "airoh-aviator-3-snow": "casti",
  "klim-ripsa-jacket": "imbracaminte",
  "fxr-x-cross-boa": "incaltaminte",
  "bca-tracker-4": "accesorii",
  "sena-50c-snow": "accesorii",
  "seadoo-motion-vest": "veste-salvare",
  "mares-flexa-54": "costume-neopren",
  "gopro-hero13-black": "accesorii",
  "ortlieb-dry-bag-30l": "accesorii",
  "jl-audio-m3-650x": "accesorii",
};

function seededNumber(key: string) {
  let hash = 2166136261;
  for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return hash >>> 0;
}

const sizesByKind = {
  helmet: ["S (55–56 cm)", "M (57–58 cm)", "L (59–60 cm)", "XL (61–62 cm)"],
  wear: ["S", "M", "L", "XL"],
  shoe: ["40", "41", "42", "43", "44", "45"],
  bike: ["S", "M", "L", "XL"],
};

function availabilityOf(stock: number, preorder: boolean): Availability {
  if (stock === 0) return preorder ? "preorder" : "unavailable";
  return stock <= 3 ? "limited" : "in-stock";
}

type ProductSeed = {
  requiresFitCheck?: boolean;
  slug: string;
  name: string;
  brand: string;
  universe: UniverseId;
  universeIds?: readonly UniverseId[];
  categoryId: string;
  price: number;
  rating?: number;
  reviews?: number;
  badge?: string;
  image?: string;
  featured?: boolean;
  partType?: string;
  stableId?: string;
  descriptiveAttributes?: Record<string, string[]>;
};

function buildProduct(seed: ProductSeed): ShopProduct {
  const { slug, name, brand, universe, categoryId } = seed;
  const category = shopCategory(categoryId);
  if (!category) throw new Error("Categorie lipsă pentru " + slug);
  const index = seededNumber(seed.stableId ?? slug);
  const commander = slug === "airoh-commander-2";
  const profile = universeProfiles[universe];
  const brandId = brandSlug(brand);
  const id = seed.stableId ?? slug;
  const sku = [universe.toUpperCase(), brandId.slice(0, 4).toUpperCase(), index.toString(36).slice(0, 5).toUpperCase()].join("-");
  const price = seed.price * 100;
  const isFeatured = seed.featured ?? false;
  const isNew = commander || seed.badge === "NOU" || (!isFeatured && index % 11 === 0);
  const isBestseller = seed.badge === "BESTSELLER" || (!isFeatured && index % 13 === 0);
  const discountPercentage = seed.badge?.startsWith("−") ? Number(seed.badge.slice(1, -1)) : !isFeatured && index % 4 === 0 ? [10, 15, 20][index % 3] : 0;
  const originalPrice = discountPercentage ? Math.round(price / (100 - discountPercentage)) * 100 : undefined;
  const helmetStyle = !isFeatured && categoryId === "casti" && universe === "moto" ? motoHelmetImages[index % motoHelmetImages.length] : undefined;
  const primaryImage = seed.image ?? helmetStyle?.[1] ?? categoryImages[universe]?.[categoryId] ?? category.image;
  const imageAltText = "Ilustrație demonstrativă pentru " + name;
  const sizes = category.sizing ? sizesByKind[category.sizing] : [];
  const stockedColour = helmetStyle?.[0] ?? (slug === "klim-dakar-pro" ? "Negru / Portocaliu" : colourNames[index % colourNames.length]);
  const otherColour = colourNames.find((colour, i) => i >= index % colourNames.length && colour !== stockedColour) ?? colourNames[0];
  const colours = commander ? commanderColours.map(([colour]) => colour) : category.sizing ? [stockedColour, otherColour] : [];
  const variantImages = commander ? Object.fromEntries(commanderColours) : {};
  const variants: ShopVariant[] = sizes.flatMap((size, i) => colours.map((colour, j) => {
    const stockQuantity = commander ? j === 3 && i < 2 ? 0 : 3 + (i + j) % 9 : (index + 9 * i + 7 * j) % 14;
    return {
      id: id + "-" + (i + 1) + "-" + (j + 1),
      sku: sku + "-" + (i + 1) + (j + 1),
      size,
      colour,
      price: price + (j ? (commander ? 1000 : 2000) : 0),
      stockQuantity,
      availability: availabilityOf(stockQuantity, false),
      image: variantImages[colour],
    };
  }));
  const stockQuantity = variants.length ? variants.reduce((total, variant) => total + variant.stockQuantity, 0) : index % 5 === 0 && !isFeatured ? 0 : 1 + index % 22;
  const availability = availabilityOf(stockQuantity, index % 2 === 0);
  const style = commander ? "Adventure" : profile.styles[index % profile.styles.length];
  const styleLabel = style.toLowerCase();
  const material = category.materials[index % category.materials.length];
  const type = seed.partType ?? category.item;
  const description = commander
    ? "Cască adventure dual-sport, ilustrată pentru ture de touring și ieșiri pe drumuri neasfaltate. Modelul din prototip prezintă un cozoroc profilat, un câmp vizual amplu și un interior detașabil. Consultă documentația producătorului înainte de utilizare."
    : type + " din selecția demonstrativă pentru " + styleLabel + ". Configurația exemplifică finisajele gamei " + brand + " și opțiunile de echipare afișate. Verifică specificațiile și configurarea cu producătorul înainte de utilizare.";
  const vehicle = fictionalVehicles[universe][index % fictionalVehicles[universe].length];
  const reviewCount = seed.reviews ?? index % 94;
  const averageRating = seed.rating ?? (reviewCount ? (37 + index % 14) / 10 : 0);
  const galleryImages = [{ src: primaryImage, alt: imageAltText }];
  if (commander) {
    galleryImages.push(
      { src: "products/shop-commander-2-front.webp", alt: "Cască negru-portocalie ilustrată, vedere frontală la trei sferturi" },
      { src: "products/shop-commander-2-rear.webp", alt: "Cască negru-portocalie ilustrată, vedere din spate la trei sferturi" },
    );
  }
  return {
    id, slug, sku, name, brandId, universeIds: seed.universeIds ?? [universe], categoryId, subcategoryId: brandSlug(type),
    shortDescription: commander ? "Cască adventure dual-sport pentru touring și off-road recreațional." : type + " pentru " + styleLabel + ", prezentat ca exemplu de configurare.",
    description,
    price, originalPrice, currency: "RON", vatRate: 21, stockQuantity, availability, isNew, isBestseller, isFeatured, discountPercentage,
    descriptionBanner: commander ? "hero/moto-hero.webp" : undefined,
    primaryImage, galleryImages, variantImages, imageAltText,
    specifications: {
      Tip: type,
      Utilizare: style,
      Material: material,
      ...(commander ? { Vizieră: "Panoramică", Interior: "Detașabil", Ventilație: "Prize de aer frontale și posterioare" } : {}),
    },
    attributes: { tip: [type], stil: [style], ...seed.descriptiveAttributes }, materials: [material], colours, sizes: [...sizes], variants,
    compatibility: category.fit && index % 3 !== 0 && !isFeatured ? [
      { vehicleType: vehicle.type, manufacturer: vehicle.make, model: vehicle.models[index % vehicle.models.length], year: 2020 + index % 6, platform: "Platformă " + (1 + index % 3), isFictional: true },
    ] : [],
    averageRating, reviewCount,
    reviews: reviewCount ? [{
      id: id + "-r1", author: "Alex D. · Profil demonstrativ", rating: Math.max(1, Math.round(averageRating)),
      title: "Impresii după primele ieșiri",
      text: "Exemplu de recenzie pentru prezentarea interfeței. Autorul și experiența descrisă sunt fictive.", isDemo: true,
    }, {
      id: id + "-r2", author: "Mara C. · Profil demonstrativ", rating: Math.max(1, Math.floor(averageRating)),
      title: "Detalii utile despre echipare",
      text: "Exemplu de recenzie. Mi-ar fi fost util să compar din prima configurațiile din ghidul de echipare.", isDemo: true,
    }] : [],
    questions: [{
      id: id + "-q1", question: "Unde pot verifica specificațiile acestei configurații?",
      answer: "Fișa curentă folosește date demonstrative. Pentru o achiziție reală, verifică fișa tehnică și recomandările producătorului.",
      isDemo: true,
    }],
    relatedProductIds: [], complementaryProductIds: [], recommendedProductIds: [],
    createdAt: "2026-" + String(1 + index % 11).padStart(2, "0") + "-" + String(1 + index % 28).padStart(2, "0"),
    updatedAt: catalogueVersion, publicationStatus: "prototype", isDemo: true, requiresFitCheck:seed.requiresFitCheck,
  };
}

const featuredProducts = [
  ...helmetModels.map((helmet) => buildProduct({
    ...helmet, universe: "moto", categoryId: "casti", featured: true,
    universeIds: helmet.slug === "airoh-commander-2" ? ["moto", "atv-ssv"] : ["moto"],
  })),
  ...seedGroups.flat().filter((product) => !helmetModels.some(({ slug }) => slug === product.slug)).map((product) => buildProduct({
    ...product, universe: product.universes[0], categoryId: productCategoryBySlug[product.slug],
    brand: [...shopBrands].sort((a, b) => b.name.length - a.name.length).find(({ name }) => normalizeSearch(product.name).startsWith(normalizeSearch(name)))?.name ?? universeProfiles[product.universes[0]].brands[0],
    image: commerceImages[product.slug] ?? productImage(product), featured: true,
    descriptiveAttributes: product.recommendation?.preferenceTags ? { sezon: [...product.recommendation.preferenceTags] } : undefined,
  })),
];

const partTypes = ["Filtru", "Ulei", "Plăcuțe de frână", "Disc de frână", "Produs de întreținere", "Spray de lanț", "Piesă de schimb", "Kit de întreținere"];
const garageExamples: Record<number, Omit<ProductSeed, "categoryId" | "universe">> = {
  0: { slug: "kn-kn-204", name: "Filtru ulei K&N KN-204", brand: "K&N", price: 69, rating: 4.6, reviews: 18, image: "products/garage-kn-filter.webp", partType: "Filtru", featured: true },
  1: { slug: "motul-7100-10w-50", name: "Motul 7100 10W-50 — 4L", brand: "Motul", price: 279, rating: 4.9, reviews: 48, image: "products/garage-motul-7100.webp", partType: "Ulei", featured: true, badge: "−10%" },
  2: { slug: "brembo-sinter", name: "Plăcuțe frână Brembo Sinter", brand: "Brembo", price: 249, rating: 4.7, reviews: 32, image: "products/garage-brembo-pads.webp", partType: "Plăcuțe de frână", featured: true },
  7: { slug: "did-525-vx3", name: "Kit lanț DID 525 VX3", brand: "DID", price: 589, rating: 4.8, reviews: 26, image: "products/garage-did-chain.webp", partType: "Kit de întreținere", featured: true },
};
export const garageDemoProductSlugs = [garageExamples[1].slug, garageExamples[2].slug, garageExamples[7].slug, garageExamples[0].slug];

const suzukiAccessoryExamples = [
  {slug:"demo-set-cutii-laterale",name:"Set cutii laterale",partType:"Bagaje",image:"panniers",price:3995},
  {slug:"demo-parbriz-touring",name:"Parbriz touring",partType:"Parbrize",image:"windscreen",price:745},
  {slug:"demo-scut-motor",name:"Protecție motor",partType:"Protecții",image:"skidplate",price:1095},
  {slug:"demo-crash-bars",name:"Protecții crash bar",partType:"Protecții",image:"crashbars",price:1295},
  {slug:"demo-sa-confort",name:"Șa confort",partType:"Confort",image:"seat",price:1445},
];

const allProducts = [...featuredProducts, ...universes.flatMap(({ slug: universe }) => {
  const profile = universeProfiles[universe];
  const categories = shopCategories.filter(({ universeIds }) => (universeIds as readonly UniverseId[]).includes(universe));
  const count = profile.count - featuredProducts.filter(({ universeIds }) => universeIds[0] === universe).length;
  return Array.from({ length: count }, (_, i) => {
    const category = categories[i % categories.length];
    const id = universe + "-" + category.id + "-" + String(i + 1).padStart(3, "0");
    const index = seededNumber(id);
    const brand = profile.brands[index % profile.brands.length];
    const price = category.range[0] + index % (category.range[1] - category.range[0]);
    const example = universe === "moto" && category.id === "piese-consumabile" ? garageExamples[Math.floor(i / categories.length)] : undefined;
    if (example) return buildProduct({ ...example, stableId: id, universe, categoryId: category.id });
    if (universe === "moto" && category.id === "imbracaminte" && i < categories.length) return buildProduct({
      slug: "moto-touring-trousers", stableId: id, name: "Pantaloni Moto Touring", brand: "EST BIKE Demo", universe,
      categoryId: category.id, price: 799, image: "products/kit-moto-touring-trousers.webp", partType: "Pantaloni",
      featured: true, reviews: 0, descriptiveAttributes: { strat: ["Protecție la vreme (demo)"] },
    });
    const accessory = universe === "moto" && category.id === "accesorii" ? suzukiAccessoryExamples[Math.floor(i / categories.length)] : undefined;
    if (accessory) return buildProduct({
      ...accessory, stableId:id, universe, categoryId:category.id, brand:"EST BIKE Demo", featured:true, reviews:0, requiresFitCheck:true,
      image:"vehicles/suzuki-detail/"+accessory.image+".webp",
    });
    const partType = category.id === "piese-consumabile" ? partTypes[Math.floor(i / categories.length) % partTypes.length] : undefined;
    return buildProduct({
      partType,
      slug: id, name: (partType ?? category.item) + " " + brand + " " + modelNames[index % modelNames.length] + " " + String(100 + i),
      brand, universe, categoryId: category.id, price,
    });
  });
})];

const byId = new Map(allProducts.map((item) => [item.id, item]));
const bySlug = new Map(allProducts.flatMap((item) => [[item.slug, item], [item.id, item]] as const));

for (const product of allProducts) {
  const universe = product.universeIds[0];
  const peers = allProducts.filter((item) => item.id !== product.id && item.universeIds.includes(universe));
  product.relatedProductIds = peers.filter(({ categoryId }) => categoryId === product.categoryId).slice(0, 5).map(({ id }) => id);
  product.complementaryProductIds = peers.filter(({ categoryId }) => categoryId !== product.categoryId).slice(0, 5).map(({ id }) => id);
  product.recommendedProductIds = peers.filter(({ isFeatured }) => isFeatured).slice(0, 5).map(({ id }) => id);
}

function search(query: string) {
  const terms = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return allProducts;
  return allProducts.filter((product) => {
    const universeNames = universes.filter(({ slug }) => product.universeIds.includes(slug)).flatMap(({ slug, name }) => [slug, name]);
    const indexedText = normalizeSearch([
      product.name, product.sku, ...product.variants.map(({ sku }) => sku), findBrand(product.brandId), shopCategory(product.categoryId)?.name,
      ...Object.values(product.attributes).flat(), ...product.materials, ...universeNames, product.shortDescription,
    ].join(" "));
    return terms.every((term) => indexedText.includes(term));
  });
}

export const catalogueRepository = {
  all: (): readonly ShopProduct[] => allProducts,
  getBySlug: (slug: string) => bySlug.get(slug),
  getById: (id: string) => byId.get(id),
  search,
  picks: (legacyPicks: readonly Product[]): readonly Product[] => legacyPicks.flatMap((preview) => {
    const product = bySlug.get(preview.slug);
    if (!product) return [];
    // The approved adventure cards keep their shorter names and artwork.
    return [{ ...toCarouselProduct(product), name: preview.name, image: preview.image }];
  }),
};

export type RecommendedProduct = Pick<ShopProduct, "id" | "slug" | "name" | "price" | "averageRating" | "reviewCount" | "primaryImage" | "universeIds" | "isNew" | "isBestseller" | "discountPercentage" | "catalogueOnly">;

export function toCarouselProduct(product: RecommendedProduct): Product {
  return {
    slug: product.slug, name: product.name, price: product.price / 100, rating: product.averageRating,
    reviews: product.reviewCount, image: product.primaryImage, universes: product.universeIds, catalogueOnly: product.catalogueOnly,
    badge: product.isNew ? "NOU" : product.discountPercentage ? "−" + product.discountPercentage + "%" : product.isBestseller ? "BESTSELLER" : undefined,
  };
}
