import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GarageWorkspace } from "../../../components/garage/workspace";
import { garagePages, type GaragePage, type GarageRoute } from "../../../lib/garage/navigation";
import { garageOffers, garageParts } from "../../../lib/garage/products";
import { vehicleRepository } from "../../../lib/vehicles/data";
import { fictionalVehicles, shopCategories } from "../../../lib/shop/catalogue-data";

type Props = { params: Promise<{ segments: string[] }>; searchParams: Promise<{ vehicul?: string; mesaj?: string }> };

function parseRoute(segments: string[]): GarageRoute {
  const [section, id, action] = segments;
  if (!Object.hasOwn(garagePages, section)) notFound();
  const page = section as GaragePage;
  if (segments.length === 1) return { section: page };
  if (page !== "vehicule" || segments.length > 3) notFound();
  if (id === "adauga" && !action) return { section: page, view: "add" };
  if (id !== "adauga" && action === "editare") return { section: page, view: "edit", id };
  if (!action) return { section: page, view: "vehicle", id };
  notFound();
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const route = parseRoute((await params).segments);
  return { title: (route.view === "add" ? "Adaugă vehicul" : route.view === "edit" ? "Editează vehiculul" : garagePages[route.section]) + " · My Garage" };
}

const vehicleSuggestions = [
  ...vehicleRepository.definitions().map(item=>({type:item.type,make:item.manufacturer,models:[item.model]})),
  ...Object.values(fictionalVehicles).flat(),
];
export default async function GarageSectionPage({ params, searchParams }: Props) {
  const route = parseRoute((await params).segments);
  const query = await searchParams;
  return <GarageWorkspace route={route} selected={typeof query.vehicul === "string" ? query.vehicul : undefined} message={query.mesaj}
    suggestions={route.view === "add" || route.view === "edit" ? vehicleSuggestions : undefined}
    products={route.section === "compatibilitate" ? garageParts() : route.section === "oferte" ? garageOffers() : undefined}
    categories={shopCategories.map(({ id, name }) => ({ id, name }))} />;
}
