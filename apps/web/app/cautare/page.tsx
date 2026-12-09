import Link from "next/link";
import { globalSearchResults } from "../../lib/search";
import { CataloguePage } from "../../components/shop/catalogue-page";
import { websiteListing } from "../../lib/website-api";
import type { CatalogueParams } from "../../lib/shop/catalogue-query";

export const metadata = {
  title: "Caută în catalog",
  alternates: { canonical: "/cautare" },
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<CatalogueParams> }) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0,120) : "";
  const remote = query ? await websiteListing<{ discovery: ReturnType<typeof globalSearchResults> }>("/cautare", params) : undefined;
  const discovery = remote?.discovery ?? (query ? globalSearchResults(query) : []);
  return <CataloguePage params={params} route="/cautare" discovery={discovery.length>0&&<section className="global-discovery">
    <h2>Vehicule, mărci și alte rezultate</h2><ul>{discovery.map(item=><li key={item.href}><Link href={item.href}>{item.name}<small>{item.category}{"related" in item ? " · Accesoriu de verificat" : ""}</small></Link></li>)}</ul>
  </section>} />;
}
