import { CataloguePage } from "../../components/shop/catalogue-page";
import type { CatalogueParams } from "../../lib/shop/catalogue-query";

export const metadata = {
  title: "Oferte & reduceri",
  alternates: { canonical: "/oferte" },
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<CatalogueParams> }) {
  return <CataloguePage params={await searchParams} route="/oferte" />;
}
