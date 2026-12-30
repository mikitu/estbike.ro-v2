import {ContextAction,type SupportContext} from "./support-context";
import { Headphones,Settings,Layers,HandCoins,ShieldCheck,Truck,MessageCircle } from "lucide-react";
import { vehicleLink,vehiclesPath } from "../../lib/vehicles/config";
import { ArrowLink,Photo } from "../visuals";

const benefits=[
  [Headphones,"Consultanță","specializată"],[Settings,"Configurare","și accesorii OEM"],[Layers,"Compatibilitate","cu echipamente"],[HandCoins,"Finanțare","informații la cerere"],[ShieldCheck,"Garanție","detalii pe model"],[Truck,"Livrare","sau ridicare"],
] as const;
export function ShowroomClosing({universe,definitionId,brandSlug,showBenefits=true,context}:{context?:SupportContext;universe:string;definitionId?:string;brandSlug?:string;showBenefits?:boolean}){
  return <>
    {showBenefits&&<ul className="vehicle-wrap vehicle-benefits">{benefits.map(([Icon,title,description])=><li key={title}><Icon aria-hidden="true" /><div><strong>{title}</strong><span>{description}</span></div></li>)}</ul>}
    <section className="vehicle-closing"><Photo file="hero/adventure-hub-hero.webp" sizes="100vw" />
      <div className="vehicle-wrap"><h2>{context?.tab==="service"?<>Ai o întrebare<br/>despre service sau garanție?</>:<>Nu ești sigur<br/>{context?"ce accesorii ți se potrivesc?":"ce model ți se potrivește?"}</>}</h2><p>{context?"Spune-ne ce model "+context.brand.name+" ai și cu ce te putem ajuta. Echipa îți poate oferi informații despre opțiunile disponibile.":"Spune-ne stilul tău de riding, experiența și planurile de aventură, iar echipa noastră îți recomandă opțiuni potrivite."}</p>
        {context?<ContextAction {...context}/>:<ArrowLink href={vehicleLink({univers:universe,definitie:definitionId,marca:brandSlug},vehiclesPath+"/recomandare")} className="button button-outline"><MessageCircle aria-hidden="true" />Primește o recomandare</ArrowLink>}</div>
    </section>
  </>;
}
