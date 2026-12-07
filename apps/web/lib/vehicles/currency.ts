import type { VehicleCurrency, VehiclePrice } from "./types";
export const showroomExchangeRate={
  sourceCurrency:"EUR",targetCurrency:"RON", units:49726, scale:10000,
  source:"Rată demonstrativă configurabilă",plannedSource:"UniCredit",effectiveAt:"2026-12-06",updatedAt:"2026-12-06",
  manuallyOverridden:false,automatic:false,isDemo:true,
} as const;
export function convertVehiclePrice(price:VehiclePrice,target:VehicleCurrency,rate=showroomExchangeRate):number{
  if(price.currency===target)return price.amount;
  return price.currency==="EUR"?Math.round(price.amount*rate.units/rate.scale):Math.round(price.amount*rate.scale/rate.units);
}
export function formatVehiclePrice(amount:number,currency:VehicleCurrency){
  return new Intl.NumberFormat("ro-RO",{useGrouping:"always",maximumFractionDigits:0}).format(amount/100)+(currency==="EUR"?" €":" lei");
}
