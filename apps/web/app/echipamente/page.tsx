import { CataloguePage } from "../../components/shop/catalogue-page";
import type { CatalogueParams } from "../../lib/shop/catalogue-query";

export const metadata = {
  title: "Echipamente & accesorii",
  description: "Catalogul demonstrativ EST BIKE pentru Moto, Biciclete, ATV & SSV, Snow și Water & Marine.",
  alternates: { canonical: "/echipamente" },
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<CatalogueParams> }) {
  return <CataloguePage params={await searchParams} route="/echipamente" />;
}
