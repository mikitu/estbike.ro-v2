"use client";
import type {BrandProps,OemModel} from "./brand-content";
import {ManufacturerEnquiry} from "./manufacturer-navigation";
import {useFinder} from "./finder-controls";
export type SupportContext=Pick<BrandProps,"brand"|"universe">&{tab:"service"|"accesorii";models:OemModel[]};
export function ContextAction({brand,universe,tab,models}:SupportContext){
  const f=useFinder(models,brand.name);
  return <ManufacturerEnquiry brand={brand} universe={universe} topic={tab} recommendation={tab==="accesorii"} details={{...f.details,category:f.get("categorie")}}
    action={tab==="service"?"Contactează echipa":"Primește o recomandare"} definitionId={f.model?.id} variantId={f.variant?.id}/>;
}
