import type { UniverseId } from "../adventure";
export const vehiclesPath="/vehicule";
export const vehicleTypes={
  moto:[["motocicleta","Motociclete"],["scuter","Scutere"]],
  velo:[["bicicleta","Biciclete"],["e-bike","E-Bike"]],
  "atv-ssv":[["atv","ATV"],["ssv","SSV"],["utv","UTV"]],
  snow:[["snowmobil","Snowmobile"]],
  marine:[["jet-ski","Jet Ski"],["ambarcatiune","Ambarcațiuni"]],
} as const;
export const vehicleSegments={
  moto:[["adventure","Adventure"],["touring","Touring"],["street","Street"],["sport","Sport"],["off-road","Off-road"],["urban","Urban"]],
  velo:[["mtb","MTB"],["road","Road"],["gravel","Gravel"],["urban","Urban"],["recreational","Recreațional"],["copii","Copii"],["pliabile","Pliabile"]],
  "atv-ssv":[["utility","Utility"],["sport","Sport"],["recreational","Recreațional"]],
  snow:[["trail","Trail"],["mountain","Mountain"],["utility","Utility"],["touring","Touring"]],
  marine:[["recreational","Recreațional"],["sport","Sport"],["utility","Utility"]],
} as const;

export const vehicleStatuses=[["in-stock","În stoc"],["on-order","La comandă"],["preorder","Precomandă"],["confirm","Disponibilitate de confirmat"],["unavailable","Indisponibil"]] as const;
export type VehicleStatus=typeof vehicleStatuses[number][0];
export const vehicleLocations=[["constanta","EST BIKE Constanța"],["campina","Brebu — Câmpina"],["furnizor","Furnizor"]] as const;
export const transactionLabels={
  quote_required:"Cere ofertă",direct_purchase:"Cere ofertă",availability_confirmation:"Verifică disponibilitatea",enquiry_only:"Solicită informații",
} as const;
export type TransactionMode=keyof typeof transactionLabels;
export const vehicleLink=(params:Record<string,string|number|undefined>={},path=vehiclesPath)=>{
  const query=new URLSearchParams();
  for(const [key,value] of Object.entries(params)) if(value!==undefined&&value!=="")query.set(key,String(value));
  return path+(query.size?"?"+query:"");
};
export const scootersPath = vehicleLink({ univers:"moto", tip:"scuter" });
export const vehicleModelPath=(brand:string,model:string)=>vehiclesPath+"/"+brand+"/"+model;
/** Resolve legacy directory links to the published showroom slug, including API lookups. */
export const vehicleBrandPath=(brand:string)=>vehiclesPath+"/marca/"+(brand==="segway-powersports"?"segway":brand);
export function segmentsLabel(universe:UniverseId, id:string){return vehicleSegments[universe].find(([key])=>key===id)?.[1]??id;}
export function vehicleTypeLabel(universe:UniverseId,id:string){return vehicleTypes[universe].find(([key])=>key===id)?.[1]??id;}
export const vehicleCommercial={allowAnonymous:false, defaultRouting:"vehicle-desk-demo"} as const;

export const vehicleNav = {
  moto:[["Motociclete","tip","motocicleta"],["Scutere","tip","scuter"]],
  velo:[["Biciclete","tip","bicicleta"],["E-Bike","tip","e-bike"],["MTB","segment","mtb"],["Road","segment","road"],["Gravel","segment","gravel"],["Urban","segment","urban"]],
  "atv-ssv":[["ATV","tip","atv"],["SSV / UTV","tip","ssv,utv"],["Utility","segment","utility"],["Sport","segment","sport"]],
  snow:[["Snowmobile","tip","snowmobil"],["Trail","segment","trail"],["Mountain","segment","mountain"],["Utility","segment","utility"]],
  marine:[["Jet Ski","tip","jet-ski"],["Ambarcațiuni","tip","ambarcatiune"]],
} as const;
