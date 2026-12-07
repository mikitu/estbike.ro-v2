import type { Metadata } from "next";
import { Showroom } from "../../components/vehicles/showroom";
import type { VehicleSearchParams } from "../../lib/vehicles/query";
const description="Explorează, compară și solicită o ofertă pentru motociclete, biciclete, ATV și SSV, snowmobile și ambarcațiuni din showroomul demonstrativ EST BIKE ADVENTURE.";
export const metadata:Metadata={title:"Vehicle Discovery — Vehicule",description,alternates:{canonical:"/vehicule"},openGraph:{title:"Vehicle Discovery",description,locale:"ro_RO",images:["/assets/hero/vehicle-discovery-hero.webp"]}};
export default async function Page({searchParams}:{searchParams:Promise<VehicleSearchParams>}){return <Showroom params={await searchParams} />;}
