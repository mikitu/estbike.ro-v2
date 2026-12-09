import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CataloguePage } from "../../../components/shop/catalogue-page";
import { ServiceRequestForm, type MatchProduct } from "../../../components/service/request-form";
import { universes } from "../../../lib/adventure";
import { businessContact } from "../../../lib/business";
import { serviceParts, serviceSections, serviceUniverses, requiresFitCheck } from "../../../lib/service/config";
import { isServiceCategory, isServiceVehicle, todayInRomania, validPreferredDate } from "../../../lib/service/requests";
import type { CatalogueParams } from "../../../lib/shop/catalogue-query";
import { vehicleRepository } from "../../../lib/vehicles/data";
import { catalogueRepository } from "../../../lib/shop/repository";
import { websiteListing } from "../../../lib/website-api";
import "../service.css";

type Props = { params: Promise<{ section: string }>; searchParams: Promise<CatalogueParams> };
export function generateStaticParams() { return serviceSections.map(({ slug }) => ({ section: slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).section;
  const entry = serviceSections.find(item => item.slug === slug);
  if (!entry) notFound();
  return { title: entry.title, alternates: { canonical: "/service/" + slug }, robots: { index: false, follow: false } };
}

export default async function ServiceSectionPage({ params, searchParams }: Props) {
  const [path, query] = await Promise.all([params, searchParams]);
  const entry = serviceSections.find(item => item.slug === path.section);
  if (!entry) notFound();
  if (entry.slug === "piese-consumabile") return <CataloguePage params={query} route="/service/piese-consumabile" />;
  if (entry.slug === "outlet") return <CataloguePage params={query} route="/service/outlet" />;

  const get = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value : "";
  };
  const universe = universes.find(item => item.slug === get("univers"));
  const rawVehicle = get("vehicul");
  const vehicle = isServiceVehicle(rawVehicle) ? rawVehicle : universe ? serviceUniverses[universe.slug].vehicle : undefined;
  const date = get("data");
  const category = get("serviciu");
  const slug = get("produs");
  const selected = catalogueRepository.getBySlug(slug);
  const parts = entry.slug === "compatibilitate"
    ? catalogueRepository.all().filter(item => serviceParts.includes(item.categoryId) || item.slug === slug)
    : entry.slug === "cerere-produs" && selected ? [selected] : [];
  const remote = await websiteListing<{items: MatchProduct[]}>("/service/" + entry.slug, query);
  const products: MatchProduct[] = remote?.items ?? parts.map(item => ({
    id: item.id, slug: item.slug, name: item.name, sku: item.sku,
    universes: item.universeIds, specialist: requiresFitCheck(item), compatibility: item.compatibility,
  }));

  const vehicleEntry = vehicleRepository.byId(get("definitie").slice(0,128));
  const variant = vehicleEntry?.listing.variants.find(item=>item.id===get("varianta"));
  const definition = vehicleEntry ? {...vehicleEntry.definition,...(variant?{year:variant.year,version:variant.version}:{})} : undefined;

  return <main id="continut" className="shell detail svc-form-page">
    <Link className="detail-back" href="/service">← Service &amp; Workshop</Link>
    <p className="eyebrow">{universe?.name ?? "Service & Workshop"}</p>
    <h1>{entry.title}</h1>
    <ServiceRequestForm kind={entry.slug} products={products} today={todayInRomania()} initial={{
      vehicle, date: validPreferredDate(date) ? date : undefined, category: isServiceCategory(category) ? category : undefined,
      garage: get("garaj").slice(0, 64), product: selected?.slug, definition,
    }} />
    <p className="svc-form-contact">Contact general EST BIKE <a href={businessContact.tel}>{businessContact.phone}</a></p>
  </main>;
}
