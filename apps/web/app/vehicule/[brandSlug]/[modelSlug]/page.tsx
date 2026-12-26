import { notFound } from "next/navigation";
import { AdventureHub } from "../../../../components/editorial";
import { ModelDetails } from "../../../../components/vehicles/model";
import { vehicleBrandPath,vehicleLink,vehicleModelPath,vehiclesPath } from "../../../../lib/vehicles/config";
import { vehicleRepository } from "../../../../lib/vehicles/data";
import { sectionPayload, websitePage } from "../../../../lib/website-api";
import { parseVehicleQuery,serializeVehicleQuery } from "../../../../lib/vehicles/query";
import type { VehicleBrand, VehicleDefinition, VehicleListing } from "../../../../lib/vehicles/types";
type Props={params:Promise<{brandSlug:string;modelSlug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export const generateStaticParams=()=>vehicleRepository.featured().map(item=>({brandSlug:item.brand.slug,modelSlug:item.definition.slug}));
async function resolve({params}:Props) {
  const {brandSlug,modelSlug}=await params;
  const remote=await websitePage(vehicleModelPath(brandSlug,modelSlug));
  const definition=sectionPayload<VehicleDefinition>(remote,"detail");
  const brand=sectionPayload<VehicleBrand>(remote,"manufacturer");
  const listing=sectionPayload<{listing:VehicleListing}>(remote,"vehicle-listing")?.listing;
  if(definition&&brand&&listing)return {brand,definition,listing};
  const entry=vehicleRepository.byPath(brandSlug,modelSlug);
  if(!entry)notFound();
  return entry;
}
export async function generateMetadata(props:Props){const {brand,definition}=await resolve(props);return {title:brand.name+" "+definition.model+" — Specificații, accesorii și ofertă",description:definition.detail?.introduction??definition.description,alternates:{canonical:vehicleModelPath(brand.slug,definition.slug)},robots:{index:false,follow:false},openGraph:{images:["/assets/"+(definition.gallery[0]??definition.image)]}};}
export default async function Page(props:Props){
  const [entry, query]=await Promise.all([resolve(props),props.searchParams]);
  const get=(key:string)=>{const value=query[key];return typeof value==="string"&&/^[\w-]{1,128}$/.test(value)?value:undefined;};
  const {brand,definition}=entry;
  const currency=get("moneda");
  const displayCurrency=currency==="RON"||currency==="EUR"?currency:undefined;
  const origin=get("din");
  const context={univers:definition.universe,moneda:displayCurrency};
  const catalog=typeof query.catalog==="string"&&query.catalog.length<=1200?Object.fromEntries(new URLSearchParams(query.catalog)):{};
  const scoped=origin==="lista"||origin==="marca"?serializeVehicleQuery(parseVehicleQuery({...catalog,...context},origin==="marca"?brand:undefined)):undefined;
  const brandPath=vehicleBrandPath(brand.slug);
  const brandHref=!entry.listing.isDemo?vehicleLink({...context,marca:brand.slug}):origin==="marca"&&scoped?brandPath+"?"+scoped:vehicleLink({...context,sursa:"vehicle_details"},brandPath);
  const listHref=origin==="lista"&&scoped?vehiclesPath+"?"+scoped:vehicleLink(context);
  return <><ModelDetails requestQuote={get("solicitare")==="oferta"} brandHref={brandHref} listHref={listHref} displayCurrency={displayCurrency} key={entry.definition.id+"-"+[get("varianta"),get("an"),get("culoare"),get("solicitare")].join("-")} entry={entry} criteria={{id:get("varianta"),year:get("an"),colour:get("culoare")}} initialTab={get("tab")} initialSelection={typeof query.configuratie==="string"?query.configuratie.slice(0,1800):undefined} />
    {definition.canonicalId && <AdventureHub title="Articole asociate" universe={definition.universe} relatedTo={definition.canonicalId}/>}
  </>;
}
