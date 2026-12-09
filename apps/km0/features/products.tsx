import { ProductWorkspace } from "./product-workspace/editor";
import { canOpenProductWorkspace, resolveProductWorkspace } from "./product-workspace/navigation";
import type { OverviewCompatibility } from "./product-workspace/command-data";
import { ProductCatalogue } from "./product-catalogue";
import Link from "next/link";
import { loadBrands, loadCategories } from "./catalogue-taxonomy/data";
import { Feedback } from "../components/management";
import type { Principal } from "../lib/access";
import { reference } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";

export async function Products({ api, principal, path, id, query }: {
  api: Km0Api; principal: Principal; path: string; id?: string; query: Record<string, string | undefined>;
}) {
  if (!id || id === "nou") return ProductCatalogue({ api, principal, query, create: id === "nou" });
  {
    const productId = reference(id);
    if (!productId) return <Feedback title="Referință de produs invalidă"><Link href={path}>Înapoi la catalog</Link></Feedback>;
    const tab = resolveProductWorkspace(query);
    const compatibility: Promise<OverviewCompatibility> | undefined =
      tab === "general" && canOpenProductWorkspace(principal, "compatibilitate")
        ? api.get("/v1/staff/products/{id}/compatibility", { params: { id: productId }, query: { limit: 1 } })
            .then(({ mode }) => ({ mode }), () => ({ unavailable: true }))
        : undefined;
    const [item,data,brands,categories] = await Promise.all([
      api.get("/v1/staff/products/{id}", { params:{id:productId} }),
      api.get("/v1/staff/products/{id}/workspace", { params:{id:productId} }),
      loadBrands(api), loadCategories(api),
    ]);
    if (item.version !== data.version) return <Feedback title="Fișa s-a modificat în timpul încărcării"><Link href={path+"/"+productId}>Reîncarcă produsul</Link></Feedback>;
    const site=(process.env.ESTBIKE_SITE_BASE_URL??"http://127.0.0.1:3002").replace(/\/$/,"");
    const variantSaved = tab === "sku" && query.salvat === "editat";
    return <ProductWorkspace key={[item.id, tab, variantSaved].join("/")} p={item} data={data} brands={brands}
      categories={categories} principal={principal} site={site} tab={tab} compatibility={compatibility} edit={query.actiune==="editare"}
      variantSaved={variantSaved} initialVariant={query.actiune==="sku"?"new":query.varianta} />;
  }
}
