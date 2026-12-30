import {sectionPayload,websitePage} from "../../../lib/website-api";
import type {VehicleBrand} from "../../../lib/vehicles/types";
import Link from "next/link";
import { RecommendationFields,VehicleEnquiryForm } from "../../../components/vehicles/actions";
import { vehicleRepository } from "../../../lib/vehicles/data";
import { parseVehicleQuery,type VehicleSearchParams } from "../../../lib/vehicles/query";
export const metadata={title:"Recomandare de vehicul",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<VehicleSearchParams>}){
  const params=await searchParams;
  const universe=params.univers?parseVehicleQuery(params).universe:undefined;
  const slug=typeof params.marca==="string"&&/^[a-z0-9-]{1,100}$/.test(params.marca)?params.marca:undefined;
  const brand=slug?sectionPayload<VehicleBrand>(await websitePage("/vehicule/marca/"+slug),"manufacturer")??vehicleRepository.brand(slug):undefined;
  const model=typeof params.definitie==="string"?vehicleRepository.byId(params.definitie)?.definition:undefined;
  return <main id="continut" className="vehicle-wrap vehicle-page vehicle-secondary vehicle-recommendation">
    <Link href="/vehicule" className="vehicle-text">← Toate vehiculele</Link><h1 className="vehicle-title">Primește o recomandare</h1>
    <p>Spune-ne cum vei folosi vehiculul și ce contează pentru următoarea ta aventură.</p>
    <div className="vehicle-panel vehicle-detail-section"><VehicleEnquiryForm type="recommendation" context={{universe,definitionId:model?.id,model:model?.model,manufacturerId:brand?.id,origin:"vehicle_recommendation"}}>{model&&<p>Model consultat · {model.manufacturer} {model.model}</p>}<RecommendationFields universe={universe} brandName={brand?.name} /></VehicleEnquiryForm></div>
  </main>;
}
