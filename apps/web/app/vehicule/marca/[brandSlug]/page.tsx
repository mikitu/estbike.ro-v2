import { cache } from "react";
import type { ApiShowroom } from "../../../../components/vehicles/showroom";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ManufacturerPage } from "../../../../components/vehicles/manufacturer-page";
import { vehicleBrandPath } from "../../../../lib/vehicles/config";
import { vehicleRepository } from "../../../../lib/vehicles/data";
import { manufacturerContent, manufacturerTab } from "../../../../lib/vehicles/manufacturers";
import { parseVehicleQuery, serializeVehicleQuery, type VehicleSearchParams } from "../../../../lib/vehicles/query";
import type { VehicleBrand } from "../../../../lib/vehicles/types";
import { sectionPayload, websitePage } from "../../../../lib/website-api";

type Props={params:Promise<{brandSlug:string}>;searchParams:Promise<VehicleSearchParams>};

export const generateStaticParams=()=>vehicleRepository.brands().map(brand=>({brandSlug:brand.slug}));

// Only local brands can enter this per-instance cache, so arbitrary slugs cannot grow it.
const missingUntil = new Map<string, number>();

/** Share one API response between metadata and rendering, including on timeouts. */
const loadBrand = cache(async (slug: string, search: string) => {
  const local = vehicleRepository.brand(slug);
  if ((missingUntil.get(slug) ?? 0) > Date.now()) return { brand: local, listing: undefined };
  const remote = await websitePage<ApiShowroom>(
    vehicleBrandPath(slug),
    Object.fromEntries(new URLSearchParams(search)),
    local && process.env.NODE_ENV === "production"
      ? () => missingUntil.set(slug, Date.now() + 60_000)
      : undefined,
  );
  return { brand: sectionPayload<VehicleBrand>(remote,"manufacturer") ?? local, listing: remote?.listing ?? undefined };
});

/** Normalize catalogue filters before fetching, ignoring tracking and navigation parameters. */
async function resolveBrand({params, searchParams}: Props) {
  const [{brandSlug}, filters] = await Promise.all([params, searchParams]);
  const tab = manufacturerTab(filters.tab);
  const models = tab === "modele";
  const saved = typeof filters.catalog === "string" ? new URLSearchParams(filters.catalog.slice(0,1200)) : undefined;
  const catalogue = saved ? Object.fromEntries(saved) : filters;
  const input = {
    ...catalogue,
    an: models || saved ? catalogue.an : undefined,
    univers: filters.univers ?? catalogue.univers,
  };
  const local = vehicleRepository.brand(brandSlug);
  // Keep the saved catalogue filters when requesting a secondary tab's content and count.
  const countInput = models || saved ? input : {univers: input.univers};
  const search = serializeVehicleQuery(parseVehicleQuery(countInput, local));
  if (!models) search.set("tab", tab);
  const {brand, listing} = await loadBrand(brandSlug, search.toString());
  if (!brand) notFound();
  // A remote-only brand can have a different default universe and different valid filters.
  const query = parseVehicleQuery(input, brand);
  const canonical = serializeVehicleQuery(models || saved ? query : parseVehicleQuery(countInput, brand));
  if (!models) canonical.set("tab", tab);
  const result = canonical.toString() === search.toString() ? listing : (await loadBrand(brandSlug, canonical.toString())).listing;
  return {brand, query, listing: result, params: filters};
}

/** Generate the canonical metadata from the shared manufacturer response. */
export async function generateMetadata(props:Props):Promise<Metadata>{
  const {brand}=await resolveBrand(props);
  const title=`${brand.name} — Modele, accesorii OEM și service`;
  const description=`Explorează modelele ${brand.name}, accesoriile OEM și informațiile despre service în showroomul EST BIKE ADVENTURE.`;
  const url=vehicleBrandPath(brand.slug);
  const image=manufacturerContent[brand.id]?.hero;
  return { title, description, alternates:{canonical:url},
    openGraph:{title,description,url,locale:"ro_RO",...(image?{images:[{url:"/assets/"+image}]}:{})} };
}

/** Pass the resolved listing to the catalogue without another API request. */
export default async function Page(props:Props){
  return <ManufacturerPage {...await resolveBrand(props)} />;
}
