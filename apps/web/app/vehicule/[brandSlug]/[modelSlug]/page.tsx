import { notFound } from "next/navigation";
import { ModelDetails } from "../../../../components/vehicles/model";
import { vehicleModelPath } from "../../../../lib/vehicles/config";
import { vehicleRepository } from "../../../../lib/vehicles/data";
type Props={params:Promise<{brandSlug:string;modelSlug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export const generateStaticParams=()=>vehicleRepository.featured().map(item=>({brandSlug:item.brand.slug,modelSlug:item.definition.slug}));
async function resolve({params}:Props){const {brandSlug,modelSlug}=await params;const entry=vehicleRepository.byPath(brandSlug,modelSlug);if(!entry)notFound();return entry;}
export async function generateMetadata(props:Props){const {brand,definition}=await resolve(props);return {title:brand.name+" "+definition.model+" — Specificații, accesorii și ofertă",description:definition.detail?.introduction??definition.description,alternates:{canonical:vehicleModelPath(brand.slug,definition.slug)},robots:{index:false,follow:false},openGraph:{images:["/assets/"+(definition.gallery[0]??definition.image)]}};}
export default async function Page(props:Props){
  const [entry, query]=await Promise.all([resolve(props),props.searchParams]);
  const get=(key:string)=>{const value=query[key];return typeof value==="string"&&/^[\w-]{1,128}$/.test(value)?value:undefined;};
  return <ModelDetails key={entry.definition.id+"-"+[get("varianta"),get("an"),get("culoare")].join("-")} entry={entry} criteria={{id:get("varianta"),year:get("an"),colour:get("culoare")}} initialTab={get("tab")} initialSelection={typeof query.configuratie==="string"?query.configuratie.slice(0,1800):undefined} />;
}
