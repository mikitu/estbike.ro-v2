import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ManufacturerPage } from "../../../../components/vehicles/manufacturer-page";
import { vehicleBrandPath } from "../../../../lib/vehicles/config";
import { vehicleRepository } from "../../../../lib/vehicles/data";
import { manufacturerContent } from "../../../../lib/vehicles/manufacturers";
import type { VehicleSearchParams } from "../../../../lib/vehicles/query";
import type { VehicleBrand } from "../../../../lib/vehicles/types";
import { sectionPayload, websitePage } from "../../../../lib/website-api";

type Props={params:Promise<{brandSlug:string}>;searchParams:Promise<VehicleSearchParams>};

export const generateStaticParams=()=>vehicleRepository.brands().map(brand=>({brandSlug:brand.slug}));

async function resolveBrand(slug: string) {
  const remote = await websitePage(vehicleBrandPath(slug));
  return sectionPayload<VehicleBrand>(remote,"manufacturer") ?? vehicleRepository.brand(slug);
}

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const brand=await resolveBrand((await params).brandSlug);
  if(!brand)notFound();
  const title=`${brand.name} — Modele, accesorii OEM și service`;
  const description=`Explorează modelele ${brand.name}, accesoriile OEM și informațiile despre service în showroomul EST BIKE ADVENTURE.`;
  const url=vehicleBrandPath(brand.slug);
  const image=manufacturerContent[brand.id]?.hero;
  return { title, description, alternates:{canonical:url},
    openGraph:{title,description,url,locale:"ro_RO",...(image?{images:[{url:"/assets/"+image}]}:{})} };
}

export default async function Page({params,searchParams}:Props){
  const brand=await resolveBrand((await params).brandSlug);
  if(!brand)notFound();
  return <ManufacturerPage brand={brand} params={await searchParams} />;
}
