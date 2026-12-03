import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CataloguePage } from "../../../components/shop/catalogue-page";
import type { CatalogueParams } from "../../../lib/shop/catalogue-query";
import { shopCategories } from "../../../lib/shop/repository";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<CatalogueParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const group = shopCategories.find(({ id }) => id === category);
  return {
    title: group?.name ?? "Categorii",
    description: group ? group.name + " în catalogul demonstrativ EST BIKE ADVENTURE." : undefined,
    alternates: { canonical: "/echipamente/" + category },
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { category } = await params;
  if (!shopCategories.some(({ id }) => id === category)) notFound();
  return <CataloguePage params={await searchParams} route="/echipamente" category={category} />;
}
