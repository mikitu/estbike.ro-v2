import { vehicleLocations,vehicleStatuses } from "../../lib/vehicles/config";
import { convertVehiclePrice,formatVehiclePrice } from "../../lib/vehicles/currency";
import type { VehicleEntry,VehiclePrice,VehicleVariant } from "../../lib/vehicles/types";
export function ShowroomPrice({ price }: { price?:VehiclePrice }){
  if(!price)return <div className="vehicle-prices"><strong>Preț la cerere</strong></div>;
  return <div className="vehicle-prices"><strong>{formatVehiclePrice(price.amount,price.currency)}</strong>
    {price.currency==="EUR"&&<small title="Conversie după rata demonstrativă configurată">≈ {formatVehiclePrice(convertVehiclePrice(price,"RON"),"RON")}</small>}</div>;
}
export const titleFor=(entry:VehicleEntry)=>entry.brand.name+" "+entry.definition.model;
export const statusLabel=(variant:VehicleVariant)=>vehicleStatuses.find(([id])=>id===variant.availability)?.[1]??"Disponibilitate de confirmat";
export const locationLabel=(id:string)=>vehicleLocations.find(([value])=>value===id)?.[1]??id;
