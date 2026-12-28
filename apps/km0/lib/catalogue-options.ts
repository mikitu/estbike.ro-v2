"use server";

import { requireSession } from "./session";
import type { paths } from "../../../packages/contracts/api";

type ShowroomQuery = NonNullable<paths["/v1/staff/showroom-manager/options/{kind}"]["get"]["parameters"]["query"]>;
export type ShowroomOptionContext = Pick<ShowroomQuery,"scope"|"usage">;

export async function findShowroomOptions(kind:"manufacturer"|"vehicleModel"|"vehicle",term:string,offset:number,
  context:ShowroomOptionContext,selectedId?:string) {
  const {api}=await requireSession();
  const registers={manufacturer:"manufacturers",vehicleModel:"models",vehicle:"configurations"} as const;
  const result=await api.get("/v1/staff/showroom-manager/options/{kind}",{
    params:{kind:registers[kind]},query:{limit:20,offset,q:term.slice(0,120),selectedId,...context},
  });
  const site=(process.env.ESTBIKE_SITE_BASE_URL??"http://127.0.0.1:3002").replace(/\/$/,"");
  const logo=(item:NonNullable<typeof result.selected>)=>({...item,logoSrc:item.demoLogo?site+"/assets/"+item.demoLogo:undefined});
  return {...result,items:result.items.map(logo),selected:result.selected?logo(result.selected):null};
}

export type OptionKind = "adventureDestination" | "adventureRoute" | "adventureExperience" | "adventureOrganiser" | "adventureArticle" | "adventureCollection" | "adventureDiscoveryExperience" | "adventureCanonicalRoute" | "adventureCanonicalExperience" | "fitmentProduct" | "fitmentSku" | "salesAssignee" | "showroomDocument" | "manufacturer" | "vehicleModel" | "listing" | "staff" | "sku" | "vehicle" | "source" | "brand" | "category" | "product" | "customer" | "partner";

export async function findOptions(kind: OptionKind, term: string, offset = 0, scope?:string) {
  const { api } = await requireSession();
  const page = { offset, limit: 20 };
  const search = term.slice(0,120)||undefined;
  if (kind === "adventureArticle") {
    const result = await api.get("/v1/staff/adventure/editorial/registry",{query:{...page,q:search,publication:"published"}});
    return {...result,items:result.items.map(item=>({id:item.id,label:item.title}))};
  }
  if (kind === "adventureCollection") {
    const result=await api.get("/v1/staff/adventure/collections",{query:{...page,q:search}});
    return {...result,items:result.items.map(item=>({id:item.id,label:item.title}))};
  }
  if (kind === "adventureDiscoveryExperience") {
    const universe = scope as NonNullable<paths["/v1/staff/adventure/content/{kind}"]["get"]["parameters"]["query"]>["universe"];
    const result = await api.get("/v1/staff/adventure/content/{kind}",{params:{kind:"experience"},
      query:{...page,q:search,universe,sort:"title"}});
    return {...result,items:result.items.filter(item=>!item.isDemo&&item.publication!=="archived").map(item=>({id:item.id,label:item.title}))};
  }
  if (kind === "adventureOrganiser") {
    const result = await api.get("/v1/staff/adventure/organisers",{query:{...page,q:term.slice(0,120)||undefined}});
    return {...result,items:result.items.map(item=>({id:item.id,label:item.name}))};
  }
  if (kind === "adventureDestination" || kind === "adventureRoute" || kind === "adventureExperience" ||
      kind === "adventureCanonicalRoute" || kind === "adventureCanonicalExperience") {
    const kinds={adventureDestination:"destination",adventureRoute:"route",adventureExperience:"experience",
      adventureCanonicalRoute:"route",adventureCanonicalExperience:"experience"} as const;
    const canonical=kind==="adventureCanonicalRoute"||kind==="adventureCanonicalExperience";
    const result=await api.get("/v1/staff/adventure/content/{kind}",{params:{kind:kinds[kind]},
      query:{...page,q:term.slice(0,120)||undefined,sort:"title"}});
    return {...result,items:result.items.filter(item=>item.id!==scope&&item.publication!=="archived"&&(!canonical||!item.isDemo))
      .map(item=>({id:item.id,label:item.title}))};
  }
  if (kind === "fitmentProduct" || kind === "fitmentSku") {
    const [id,productId] = (scope??"").split(":");
    const variants = kind === "fitmentSku";
    const result = await api.get("/v1/staff/showroom-manager/models/{id}/fitment/options",{
      params:{id},query:{...page,q:term.trim().slice(0,120)||undefined,productId:productId||undefined,variants:variants?"true":undefined},
    });
    return {...result,items:result.items.map(item=>({
      id:item.productVariantId??item.productId,
      label:variants?[item.product,item.variantLabel,item.sku].filter(Boolean).join(" · "):item.product,
      isDemo:item.demo,productIdentity:item,
    }))};
  }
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
    return {...result,items:result.items.filter(item=>item.status!=="archived"&&!item.isDemo).map(item=>({id:item.id,label:item.name,logoId:item.assetId??undefined}))};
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
