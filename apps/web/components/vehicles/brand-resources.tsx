import {ExternalLink} from "lucide-react";
import {Photo} from "../visuals";
import type {PublicDocument} from "./brand-content";

export function BrandResources({photo,alt,links=[],children}:{
  photo?:string;alt:string;links?:Pick<PublicDocument,"external"|"title">[];children:React.ReactNode;
}){
  return <div className="brand-resources">
    <div>{children}
      {links.map(link=><a key={link.external} href={link.external} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={17} aria-hidden/>{link.title}</a>)}
      {links.length>0&&<small>Resurse externe. Verifică modelul, anul și piața înainte de a alege o piesă.</small>}
    </div>
    {photo&&<div className="brand-resource-photo"><Photo file={photo} alt={alt} sizes="(max-width: 640px) 95vw, 320px"/></div>}
  </div>;
}
