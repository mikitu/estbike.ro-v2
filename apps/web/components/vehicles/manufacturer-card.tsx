import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { universes } from "../../lib/adventure";
import { vehicleBrandPath, vehicleLink } from "../../lib/vehicles/config";
import type { DirectoryQuery } from "../../lib/vehicles/directory";
import type { DirectoryCard } from "../../lib/vehicles/directory-results";
import { Photo } from "../visuals";
import { DirectoryBrandLink } from "./directory-controls";
import "./manufacturer-card.css";

export function ManufacturerCard({item,query,source="manufacturer_directory"}:{
  item:DirectoryCard; query:DirectoryQuery; source?:"manufacturer_directory"|"universe_page";
}){
  const {brand,count,image,representative}=item;
  const labels=universes.filter(({slug})=>item.universes.includes(slug));
  const context=labels.map(item=>item.name).join(" · ");
  return <li>
    <DirectoryBrandLink href={vehicleLink({univers:query.universe,tip:query.type,sursa:source},vehicleBrandPath(brand.slug))} slug={brand.slug} universe={query.universe} source={source}>
      <div className="directory-card-photo">
        <Photo file={image} alt={representative?"Imagine ilustrativă pentru "+context:"Vehicul "+brand.name+" · imagine ilustrativă"} sizes="(max-width: 680px) 125px, (max-width: 940px) 150px, 12vw" />
      </div>
      <div className="directory-card-info">
        <h3 data-long={brand.name.length>13||undefined}>{brand.logo?<Image unoptimized={brand.logo.startsWith("showroom/")} src={"/assets/"+brand.logo} alt={brand.name} width={281} height={60} sizes="130px" />:brand.name}</h3>
        <p>{count} {count===1?"model":"modele"}</p>
        <p className="directory-context">{context}</p>
      </div>
      <span className="directory-card-action"><span>Explorează marca</span><ArrowRight aria-hidden="true" /></span>
    </DirectoryBrandLink>
  </li>;
}
