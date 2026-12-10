import type { components } from "../../../../packages/contracts/api";

export type Manufacturer = components["schemas"]["ShowroomManufacturerDetail"];
export type Model = components["schemas"]["ShowroomModelDetail"];
export type Configuration = components["schemas"]["ShowroomConfigurationDetail"];
export type Listing = components["schemas"]["ShowroomListingDetail"];
export type Asset = components["schemas"]["ShowroomAsset"];
export type Register = "manufacturers"|"models"|"configurations"|"listings";
export type Owner = Exclude<Register,"listings">;

export const routes = { manufacturers:"/operatiuni/producatori",models:"/operatiuni/vehicule",
  configurations:"/operatiuni/variante",listings:"/operatiuni/listari" } as const;
export const definition = {
  manufacturers:{title:"Producători",singular:"Producător",create:"Producător nou",
    description:"Gestionează producătorii de vehicule, portofoliul de modele și prezența lor în showroom-ul EST BIKE."},
  models:{title:"Modele de vehicule",singular:"Model",create:"Model nou",
    description:"Gestionează modelele de vehicule, configurațiile tehnice și prezența lor comercială în showroom."},
  configurations:{title:"Variante și configurații",singular:"Configurație",create:"Variantă nouă",
    description:"Gestionează configurațiile tehnice și variantele comerciale ale modelelor de vehicule."},
  listings:{title:"Listări comerciale",singular:"Listare",create:"Listare nouă",
    description:"Gestionează ofertele comerciale, prețurile și disponibilitatea variantelor de vehicule din showroom."},
} as const;
export const universeLabels={moto:"MOTO",velo:"VELO","atv-ssv":"ATV & SSV",snow:"SNOW",marine:"WATER & MARINE"} as const;
export const statusLabels={draft:"Ciornă",published:"Publicat",archived:"Arhivat",suspended:"Suspendat"} as const;
export const commercialLabels={unknown:"Necunoscută",prospect:"În discuție",active:"Activă",inactive:"Inactivă"} as const;
export const saleLabels={quote_required:"Necesită ofertă",direct_purchase:"Cumpărare directă",
  availability_confirmation:"Confirmare disponibilitate",enquiry_only:"Doar solicitare"} as const;
export const availabilityLabels={unknown:"Necunoscută",available:"Disponibilitate confirmată",on_order:"La comandă",
  reserved:"Rezervat",unavailable:"Indisponibil"} as const;
export const dealerCapabilities={showroom:"Showroom",sales:"Vânzări",service:"Service",oem:"Accesorii OEM",parts:"Comandă piese"} as const;
export const documentLabels={catalogue:"Catalog producător",brochure:"Broșură",technical:"Fișă tehnică",price_list:"Listă de prețuri",
  oem_catalogue:"Catalog OEM",manual:"Manual",service:"Document de service",warranty:"Garanție",agreement:"Acord comercial",certificate:"Certificat",bulletin:"Buletin tehnic",installation:"Ghid de instalare",other:"Alt document"} as const;
export function keys<T extends object>(value:T) { return Object.keys(value) as (keyof T & string)[]; }
export function link(path:string,parameters:Record<string,string|undefined>) {
  const search=new URLSearchParams();
  for (const [key,value] of Object.entries(parameters)) if (value) search.set(key,value);
  return path+(search.size?"?"+search:"");
}
export function money(amount:string|null,currency:string|null) {
  return amount!==null&&currency ? new Intl.NumberFormat("ro-RO",{style:"currency",currency}).format(Number(amount)/100) : undefined;
}
