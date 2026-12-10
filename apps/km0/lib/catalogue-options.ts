"use server";

import { requireSession } from "./session";

export type OptionKind = "salesAssignee" | "showroomDocument" | "manufacturer" | "vehicleModel" | "listing" | "staff" | "sku" | "vehicle" | "source" | "brand" | "category" | "product" | "customer" | "partner";

export async function findOptions(kind: OptionKind, term: string, offset = 0, scope?:string) {
  const { api } = await requireSession();
  const page = { offset, limit: 20 };
  if (kind === "salesAssignee") return api.get("/v1/staff/sales/enquiries/assignees",{query:{...page,q:term.slice(0,120),requestId:scope}});
  if (kind === "showroomDocument") {
    const result=await api.get("/v1/staff/showroom-documents",{query:{...page,q:term.slice(0,120)}});
    return {...result,items:result.items.filter(item=>item.sourceAvailable&&item.status!=="archived").map(item=>({
      id:item.id,label:item.title+(item.versionLabel?" · "+item.versionLabel:""),
    }))};
  }
  if (kind === "manufacturer" || kind === "vehicleModel") {
    const result = await api.get(kind === "manufacturer" ? "/v1/staff/showroom-manager/manufacturers" : "/v1/staff/showroom-manager/models",
      {query:{...page,q:term.slice(0,120)}});
    return {...result,items:result.items.filter(item=>item.status!=="archived"&&!item.isDemo).map(item=>({id:item.id,label:item.name}))};
  }
  if (kind === "listing") {
    const result = await api.get("/v1/staff/showroom/listings",{ query:{ ...page,q:term.slice(0,120) } });
    return { ...result,items:result.items.filter(item=>!item.isDemo).map(item=>({ id:item.id,label:[item.manufacturer,item.model,item.variant,item.code].join(" · ") })) };
  }
  if (kind === "product") {
    const result = await api.get("/v1/staff/catalogue/products", { query: { ...page, q: term.slice(0, 120) } });
    return { ...result, items: result.items.map(item => ({ id: item.id, label: item.name })) };
  }
  if (kind === "brand" || kind === "category" || kind === "customer" || kind === "partner") {
    const directory = { brand: "/v1/staff/product-brands", category: "/v1/staff/categories",
      customer: "/v1/staff/customers", partner: "/v1/staff/promotions/partners" } as const;
    const result = await api.get(directory[kind], { query: page });
    return { ...result, items: result.items.map(item => ({ id: item.id, label: item.name })) };
  }
  const paths = {
    staff: "/v1/staff/task-assignees",
    sku: "/v1/staff/catalogue-options/skus",
    vehicle: "/v1/staff/catalogue-options/vehicle-variants",
    source: "/v1/staff/supplier-sources",
  } as const;
  if (!Object.hasOwn(paths, kind)) throw new Error("Selecție invalidă");
  return api.get(paths[kind], { query: { ...page, q: term.slice(0, 120) } });
}
