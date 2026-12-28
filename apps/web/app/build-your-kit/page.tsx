import type { Metadata } from "next";
import { KitBuilder } from "../../components/kit/builder";
import { kitPath } from "../../lib/kit/config";

const description="Configurează echipamentul potrivit pentru aventura ta, în funcție de activitate, sezon, buget și preferințe. Descoperă recomandări pentru Moto, Biciclete, ATV & SSV, Snow și Marine.";
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({searchParams}:Props):Promise<Metadata> {
  const query=await searchParams;
  return {
    title:"Build Your Kit — Configurează-ți echipamentul",description,alternates:{canonical:kitPath},
    openGraph:{title:"Build Your Kit",description,locale:"ro_RO",images:[{url:"/assets/hero/build-your-kit-hero.webp",alt:"Motocicletă și echipament de aventură la apus"}]},
    robots:query.kit||query.salvat||query.vehicleId||query.scop?{index:false,follow:false}:undefined,
  };
}

export default async function BuildYourKitPage({searchParams}:Props) {
  const query=await searchParams;
  const keys=["univers","activitate","sezon","vehicleId","vehicleDefinitionId","vehicleVariantId","productId","variantId","kit","salvat","sursa","articol","categorie","scop","montaj"];
  const params=Object.fromEntries(keys.flatMap(key=>{
    const value=query[key];
    return typeof value==="string"&&value.length<=(key==="kit"?6000:128)?[[key,value]]:[];
  }));
  return <KitBuilder key={JSON.stringify(params)} params={params} />;
}
