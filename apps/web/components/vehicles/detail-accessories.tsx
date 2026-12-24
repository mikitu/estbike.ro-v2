"use client";
import Link from "next/link";
import { ChevronRight, Heart, PackagePlus, Settings } from "lucide-react";
import { useRef,useState } from "react";
import { serviceHref } from "../../lib/service/config";
import { evaluateCompatibility } from "../../lib/shop/compatibility";
import { catalogueRepository, findBrand } from "../../lib/shop/repository";
import { availabilityLabels, formatMoney, productHref } from "../../lib/shop/types";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { convertVehiclePrice, formatVehiclePrice } from "../../lib/vehicles/currency";
import type { VehicleEntry, VehicleVariant } from "../../lib/vehicles/types";
import { useShop } from "../shop/shop-provider";
import { ArrowLink, Photo } from "../visuals";
import { CommercialAction } from "./actions";

export function DetailAccessories({entry,variant,full = false,accessorySlugs,initialSelection = ""}:{entry:VehicleEntry;variant:VehicleVariant;full?:boolean;accessorySlugs?:readonly string[];initialSelection?:string}){
  const { definition, brand, listing }=entry;
  const { favoritesReady, isFavorite, toggleFavorite }=useShop();
  const [selected,setSelected]=useState<Record<string,string>>(()=>Object.fromEntries(initialSelection.split(",").slice(0,12).flatMap(value=>{
    const [id,option=""]=value.split(":");
    return /^[\w-]{1,128}$/.test(id)&&/^[\w-]{0,128}$/.test(option)?[[id,option]]:[];
  })));
  const [configure,setConfigure]=useState(Boolean(initialSelection));
  const currentSelection=useRef(selected);
  function updateSelection(change:(current:Record<string,string>)=>Record<string,string>){
    const next=change(currentSelection.current);
    currentSelection.current=next;
    setSelected(next);
    const url=new URL(window.location.href);
    const serialized=Object.entries(next).map(([id,option])=>id+(option?":"+option:"")).join(",");
    if(serialized)url.searchParams.set("configuratie",serialized);else url.searchParams.delete("configuratie");
    window.history.replaceState(null,"",url);
    trackVehicle("accessory",{model:definition.id,universe:definition.universe});
  }
  const situation={definitie:definition.id,varianta:variant.id,vehicul:definition.type};
  const snapshot={...definition,year:variant.year,version:variant.version};
  const items=(accessorySlugs??definition.accessoryIds).flatMap(slug=>{
    const product=catalogueRepository.getBySlug(slug);
    return product?[{product,fit:evaluateCompatibility(snapshot,product.compatibility,true)}]:[];
  });
  const scope="/echipamente?"+new URLSearchParams({definitie:definition.id,varianta:variant.id,oem:"1"});
  const chosen=items.flatMap(({product,fit})=>{
    if(!Object.hasOwn(selected,product.id)||fit.status==="incompatible"||!product.stockQuantity)return [];
    const option=product.variants.find(item=>item.id===selected[product.id]&&item.stockQuantity>0);
    return product.variants.length&&!option?[]:[{product,option,fit}];
  });
  const subtotal=chosen.reduce((sum,{product,option})=>sum+(option?.price??product.price),0);
  const price=variant.price??listing.price;
  const combined=price ? convertVehiclePrice(price,"RON")+subtotal : undefined;

  return <section className="vd-accessories" aria-label="Accesorii OEM">
    <h2 className="vd-heading">Accesorii OEM {brand.name}</h2>
    {!items.length ? <p className="vehicle-panel vd-empty">Catalogul de accesorii pentru această configurație este în pregătire.</p> : <>
      <ul className="vd-accessory-grid">
        {items.slice(0,6).map(({product,fit})=><li key={product.id} className="vd-accessory-card">
          <button type="button" aria-label={(isFavorite(product.id)?"Elimină din favorite ":"Salvează ")+product.name} aria-pressed={isFavorite(product.id)} disabled={!favoritesReady} onClick={()=>toggleFavorite(product.id)}><Heart aria-hidden="true" fill={isFavorite(product.id)?"currentColor":"none"} /></button>
          <Link href={productHref(product.slug)}><span className="vd-accessory-photo"><Photo file={product.primaryImage} sizes="(max-width: 660px) 44vw, 14vw" /></span><strong>{product.name}</strong></Link>
          <span className="vd-accessory-brand">{findBrand(product.brandId)}</span>
          <b>{formatMoney(product.price)}</b>
          {full&&<><small>{product.shortDescription} · {product.sku}</small><small>{availabilityLabels[product.availability]} · {fit.label}</small>
            {fit.status!=="verified"&&<Link className="vd-fit-link" href={serviceHref("compatibilitate",{...situation,produs:product.slug})}>Cere verificare</Link>}</>}
        </li>)}
        <li className="vd-accessory-all"><Link href={scope}><Settings aria-hidden="true"/><span>Vezi toate accesoriile OEM</span><ChevronRight aria-hidden="true" /></Link></li>
      </ul>
      <p className="vehicle-note">Selecție demonstrativă. Originea OEM și compatibilitatea necesită confirmare pentru fiecare produs.</p>
      {full&&<>
        <div className="vd-accessory-actions"><ArrowLink href={scope}>Deschide catalogul filtrat</ArrowLink><button type="button" className="vehicle-button outline" aria-expanded={configure} aria-controls="vd-accessory-config" onClick={()=>{setConfigure(!configure);if(!configure)trackVehicle("configuration",{model:definition.id,universe:definition.universe});}}><PackagePlus aria-hidden="true" />Configurează vehiculul</button></div>
        {configure&&<div className="vehicle-panel vd-accessory-config" id="vd-accessory-config">
          <h3>Configurația ta pentru ofertă</h3><p>{definition.model} · {variant.colour} · {variant.year}</p>
          {items.map(({product,fit})=>{
            const included=Object.hasOwn(selected,product.id), options=product.variants.filter(option=>option.stockQuantity>0);
            return <div className="vd-config-row" key={product.id}><label><input type="checkbox" checked={included}
              disabled={!product.stockQuantity||fit.status==="incompatible"||(product.variants.length>0&&!options.length)} onChange={event=>updateSelection(previous=>{
                const next={...previous};
                if(event.target.checked)next[product.id]=options[0]?.id??"";else delete next[product.id];
                return next;
              })} />{product.name} · {formatMoney(options.find(option=>option.id===selected[product.id])?.price??product.price)}</label>
              <small>{fit.label}</small>
              {included&&options.length>0&&<label>Variantă {product.name}<select value={selected[product.id]} onChange={event=>updateSelection(previous=>({...previous,[product.id]:event.target.value}))}>{options.map(option=><option value={option.id} key={option.id}>{[option.size,option.colour,formatMoney(option.price)].join(" · ")}</option>)}</select></label>}
              {fit.verified?.requiredProductIds?.map(id=><p key={id}>Piesă necesară · {catalogueRepository.getById(id)?.name??id}</p>)}
            </div>;
          })}
          <p>Vehicul · {price?formatVehiclePrice(price.amount,price.currency):"Preț la cerere"}</p>
          <p>Subtotal accesorii · <strong>{formatMoney(subtotal)}</strong></p>
          {combined!==undefined&&<p>Total estimat · <strong>{formatMoney(combined)}</strong></p>}
          {chosen.length>0&&<CommercialAction entry={entry} variant={variant} detailed configuration={{items:JSON.stringify(chosen.map(({product,option,fit})=>({product:product.id,variant:option?.id,fit:fit.status}))),subtotal}} />}
        </div>}
      </>}
    </>}
  </section>;
}
