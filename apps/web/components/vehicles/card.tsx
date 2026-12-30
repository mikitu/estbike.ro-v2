import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { segmentsLabel,vehicleBrandPath,vehicleLink,vehicleModelPath } from "../../lib/vehicles/config";
import { mainVariant,serializeVehicleQuery,techFields,type VehicleQuery } from "../../lib/vehicles/query";
import type { VehicleEntry } from "../../lib/vehicles/types";
import { Photo } from "../visuals";
import { CommercialAction,VehicleCompare,VehicleFavorite } from "./actions";
import { ShowroomPrice,statusLabel,titleFor } from "./pricing";

/** Fetch dynamic showroom details only when the visitor opens a card. */
export function VehicleCard({entry,compact=false,showManufacturer=false,manufacturerScoped=false,query}:{entry:VehicleEntry;compact?:boolean;showManufacturer?:boolean;manufacturerScoped?:boolean;query?:VehicleQuery}){
  const {definition,listing,brand}=entry;
  const variant=mainVariant(listing);
  const href=vehicleLink(query?{univers:query.universe,moneda:query.currency,din:manufacturerScoped?"marca":"lista",
    catalog:serializeVehicleQuery(query).toString()}:undefined,vehicleModelPath(brand.slug,definition.slug));
  const displaySpecs=Object.entries(definition.specs).filter(([key])=>listing.isDemo||["cilindree","putere","baterie"].includes(key)).slice(0,2).map(([key,value])=>{
    const spec=techFields[key as keyof typeof techFields];
    return String(value)+(spec?.[1]?" "+spec[1]:"");
  });
  return <article className="vehicle-card" data-compact={compact||undefined} data-wide={definition.image.startsWith("garage/")||undefined}>
    <Link prefetch={false} className="vehicle-card-link" href={href}>
      <div className="vehicle-card-photo"><Photo file={definition.image} sizes="(max-width: 680px) 95vw, (max-width: 1000px) 43vw, 27vw" /></div>
      <div className="vehicle-card-info"><h3>{manufacturerScoped?definition.model:titleFor(entry)}</h3><p>{[segmentsLabel(definition.universe,definition.segment),...displaySpecs].join(" · ")}</p>
        <ShowroomPrice price={variant.price??listing.price} currency={query?.currency} /></div>
    </Link>
    {showManufacturer&&<Link prefetch={false} className="vehicle-text vehicle-card-make" href={vehicleLink({univers:definition.universe,moneda:query?.currency,sursa:"vehicle_discovery"},vehicleBrandPath(brand.slug))}>Explorează marca {brand.name}</Link>}
    {!compact&&<>{(manufacturerScoped&&listing.manufacturerRank===1||listing.badge||variant.availability==="in-stock"||variant.availability==="preorder")&&<span className="vehicle-badge" data-stock={variant.availability}>{manufacturerScoped&&listing.manufacturerRank===1?"Nou":listing.badge??statusLabel(variant)}</span>}
      <VehicleFavorite entry={entry} /><div className="vehicle-card-actions"><VehicleCompare entry={entry} /><CommercialAction entry={entry} variant={variant} origin={manufacturerScoped?"manufacturer":undefined} /></div></>}
    {compact&&<Link prefetch={false} href={href} className="vehicle-card-more" aria-label={"Vezi "+titleFor(entry)}><ArrowRight aria-hidden="true" /></Link>}
  </article>;
}
