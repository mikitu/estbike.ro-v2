"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Headphones, Heart, Scale, ShoppingCart } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { universes } from "../../lib/adventure";
import { validServicePhone, validPreferredDate, todayInRomania, serviceRequestRepository } from "../../lib/service/requests";
import { catalogueRepository } from "../../lib/shop/repository";
import { formatMoney, productHref } from "../../lib/shop/types";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { transactionLabels, vehicleCommercial } from "../../lib/vehicles/config";
import { ShowroomPrice,titleFor,locationLabel } from "./pricing";
import { mainVariant } from "../../lib/vehicles/query";
import type { VehicleEntry, VehicleVariant } from "../../lib/vehicles/types";
import { ModalFrame } from "../modal-frame";
import { useShop } from "../shop/shop-provider";


export function VehicleFavorite({ entry, labelled = false }: {entry:VehicleEntry;labelled?:boolean}){
  const { ready,isFavorite,toggleFavorite }=useShop();
  const key="vehicle:"+entry.definition.id;
  return <button className={labelled?"vd-interaction":"vehicle-heart"} aria-label={(isFavorite(key)?"Elimină din favorite ":"Salvează ")+titleFor(entry)} type="button"
    aria-pressed={isFavorite(key)} disabled={!ready} onClick={()=>{toggleFavorite(key);trackVehicle("favorite",{model:entry.definition.id,universe:entry.definition.universe});}}><Heart aria-hidden="true" fill={isFavorite(key)?"currentColor":"none"} />{labelled&&(isFavorite(key)?"Salvat":"Salvează")}</button>;
}
export function VehicleCompare({ entry, inline = false }: {entry:VehicleEntry;inline?:boolean}){
  const {ready,vehicleComparison,toggleVehicleComparison}=useShop();
  const id=entry.definition.id;
  const selected=vehicleComparison.includes(id);
  return <button className={inline?"vd-interaction":"vehicle-button outline"} type="button" disabled={!ready} aria-pressed={selected}
    aria-label={(selected?"Elimină din comparație ":"Compară ")+titleFor(entry)} onClick={()=>{if(toggleVehicleComparison(id))trackVehicle("comparison",{model:id,universe:entry.definition.universe});}}>
    <Scale aria-hidden="true" />{selected?"Selectat":"Compară"}</button>;
}

type EnquiryType="quote"|"availability"|"information"|"recommendation"|"test-ride";
const formIntro={
  quote:"Cere ofertă",availability:"Verifică disponibilitatea",information:"Solicită informații",recommendation:"Primește o recomandare","test-ride":"Solicită test ride",
};

export function VehicleEnquiryForm({type,context,children,onSuccess}:{
  type:EnquiryType;context:Record<string,string|number|undefined>;children?:ReactNode;onSuccess?:(id:string)=>void;
}){
  const [result,setResult]=useState<ReturnType<typeof serviceRequestRepository.previewEnquiry>>();
  const [error,setError]=useState("");
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    const value=(key:string)=>String(fields.get(key)??"").trim();
    const name=value("name"),phone=value("phone"),email=value("email");
    if(type==="test-ride" && !validPreferredDate(value("date"))){setError("Alege o dată începând de astăzi.");return;}
    const anonymous=!phone&&!email;
    if(anonymous&&!vehicleCommercial.allowAnonymous){setError("Pentru a-ți putea răspunde, avem nevoie de un număr de telefon sau de o adresă de email.");return;}
    if(!anonymous&&!name){setError("Introdu numele pentru solicitare.");return;}
    if(phone&&!validServicePhone(phone)){setError("Introdu un număr de telefon valid.");return;}
    if(value("method")==="phone"&&!phone||value("method")==="email"&&!email){setError("Completează datele pentru metoda de contact aleasă.");return;}
    const record=serviceRequestRepository.previewEnquiry({
      kind:"vehicle-enquiry",enquiryType:type,contact:anonymous?undefined:{name,phone,email:email||undefined},message:value("message")||undefined,
      context:{...context,universe:value("universe")||context.universe,activity:value("activity")||undefined,experience:value("experience")||undefined,
        budget:value("budget")||undefined,type:value("vehicleType")||undefined,brandPreference:value("brandPreference")||undefined,modelPreference:value("modelPreference")||undefined,preferredMethod:value("method")||undefined,requestedDate:value("date")||undefined,preferredLocation:value("location")||undefined},
    });
    setResult(record);
    onSuccess?.(record.id);
  }

  if(result)return <div role="status" className="vehicle-form-status"><strong>Solicitare demonstrativă înregistrată</strong><p>{result.anonymous?"Solicitare anonimă, fără posibilitate de răspuns direct.":"Solicitarea a fost simulată. Datele de contact nu au fost transmise."}</p>{type==="test-ride"&&<p>Data și disponibilitatea rămân de confirmat.</p>}<small>Referință demo {result.id.slice(0,8)}</small></div>;

  return <form className="vehicle-form" onSubmit={submit}>
    {children}
    <label>Ce informații dorești?<textarea name="message" rows={3} maxLength={700} /></label>
    <div className="vehicle-form-fields"><label>Nume<input name="name" autoComplete="name" maxLength={100} /></label>
      <label>Telefon<input name="phone" type="tel" autoComplete="tel" maxLength={25} /></label>
      <label>Adresă de email<input name="email" type="email" autoComplete="email" maxLength={120} /></label>
      {type==="recommendation"&&<label>Metoda de contact<select name="method"><option value="">Oricare</option><option value="phone">Telefon</option><option value="email">Email</option></select></label>}</div>
    {error&&<p role="alert" className="vehicle-error">{error}</p>}
    <p className="vehicle-note">Formular demonstrativ. Solicitarea este simulată în browser.</p>
    <button className="vehicle-button primary" type="submit">Simulează solicitarea <ArrowRight aria-hidden="true" /></button>
  </form>;
}

function PurchaseDialog({ entry,close }: {entry:VehicleEntry;close:()=>void}){
  const product=entry.listing.shopProductId?catalogueRepository.getById(entry.listing.shopProductId):undefined;
  const [variantId,setVariantId]=useState("");
  const {addProduct,ready}=useShop();
  const variant=product?.variants.find(item=>item.id===variantId);
  return <ModalFrame title={"Adaugă în coș · "+titleFor(entry)} close={close} className="vehicle-dialog">
    {product?<form className="vehicle-form" onSubmit={event=>{event.preventDefault();if(addProduct(product,variant))close();}}>
      {product.variants.length>0&&<label>Variantă<select required value={variantId} onChange={event=>setVariantId(event.target.value)}><option value="">Alege mărimea și culoarea</option>
        {product.variants.map(item=><option key={item.id} value={item.id} disabled={!item.stockQuantity}>{[item.size,item.colour,formatMoney(item.price)].filter(Boolean).join(" · ")}</option>)}</select></label>}
      <p>Total produs <strong>{formatMoney(variant?.price??product.price)}</strong></p>
      <Link href={productHref(product.slug)}>Vezi pagina din catalog</Link>
      <button className="vehicle-button primary" type="submit" disabled={!ready||(product.variants.length>0&&!variant)}><ShoppingCart aria-hidden="true" />Confirmă adăugarea în coș</button>
    </form>:<p>Varianta din catalog este momentan indisponibilă.</p>}
  </ModalFrame>;
}

export function CommercialAction({entry,variant=mainVariant(entry.listing),detailed=false,configuration,origin}:{entry:VehicleEntry;variant?:VehicleVariant;detailed?:boolean;origin?:"manufacturer";configuration?:{items:string;subtotal:number}}){
  const [open,setOpen]=useState(false);
  const mode=configuration?"quote_required":variant.mode??entry.listing.mode;
  const type:EnquiryType=mode==="quote_required"?"quote":mode==="availability_confirmation"?"availability":"information";
  return <><button type="button" className="vehicle-button primary" aria-label={(configuration?"Cere ofertă pentru configurație":transactionLabels[mode])+" · "+titleFor(entry)} onClick={()=>setOpen(true)}>{detailed&&<Headphones aria-hidden="true" />}{configuration?"Cere ofertă pentru configurație":transactionLabels[mode]}<ArrowRight aria-hidden="true" /></button>
    {open&&(mode==="direct_purchase"?<PurchaseDialog entry={entry} close={()=>setOpen(false)} />:
      <ModalFrame title={formIntro[type]} className="vehicle-dialog" close={()=>setOpen(false)}>
        <div className="vehicle-enquiry-context"><strong>{titleFor(entry)}</strong><p>{variant.year} · {variant.version} · {variant.colour}</p>
          <p>{variant.locationIds.map(locationLabel).join(" · ")}</p>{configuration&&<p>Accesorii selectate · {formatMoney(configuration.subtotal)} · potrivire de confirmat unde este necesar.</p>}<ShowroomPrice price={variant.price??entry.listing.price} /></div>
        <VehicleEnquiryForm type={type} context={{
          definitionId:entry.definition.id,listingId:entry.listing.id,variantId:variant.id,universe:entry.definition.universe,manufacturer:entry.brand.name,
          model:entry.definition.model,colour:variant.colour,version:variant.version,year:variant.year,locations:variant.locationIds.join(","),
          price:(variant.price??entry.listing.price)?.amount,currency:(variant.price??entry.listing.price)?.currency,origin:origin??(detailed?"vehicle_detail":"vehicle_discovery"),manufacturerId:entry.brand.id,
          accessories:configuration?.items,accessorySubtotalBani:configuration?.subtotal,
        }} onSuccess={()=>trackVehicle(type==="availability"?"availability":"offer",{model:entry.definition.id,universe:entry.definition.universe})} />
      </ModalFrame>)}
  </>;
}

export function RecommendationFields({universe:initialUniverse, brandName}:{universe?:string;brandName?:string}){
  const [universe,setUniverse]=useState(initialUniverse??"");
  return <div className="vehicle-form-fields">
    <label>Univers<select name="universe" value={universe} onChange={event=>setUniverse(event.target.value)}><option value="">Încă aleg</option>{universes.map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
    <label>Unde vrei să folosești vehiculul?<input name="activity" maxLength={120} /></label>
    <label>Experiență<select name="experience"><option value="">Alege nivelul</option><option>Începător</option><option>Intermediar</option><option>Avansat</option></select></label>
    <label>Buget aproximativ<input name="budget" maxLength={40} placeholder="de exemplu 9.000 EUR" /></label>
    <label>Tip de vehicul<input name="vehicleType" maxLength={80} /></label>
    <label>Marcă preferată<input name="brandPreference" maxLength={80} defaultValue={brandName} /></label>
  </div>;
}

export function TestRideAction({entry,variant}:{entry:VehicleEntry;variant:VehicleVariant}){
  const [open,setOpen]=useState(false);
  const locations=entry.definition.testRideLocationIds??[];
  if(!locations.length||variant.availability==="unavailable")return null;
  return <><button className="vehicle-button outline" type="button" onClick={()=>setOpen(true)}><CalendarDays aria-hidden="true" />Solicită test ride</button>
    {open&&<ModalFrame title="Solicită test ride" className="vehicle-dialog" close={()=>setOpen(false)}>
      <p>{titleFor(entry)} · {variant.colour} · {variant.year}</p>
      <VehicleEnquiryForm type="test-ride" onSuccess={()=>trackVehicle("test-ride",{model:entry.definition.id})} context={{definitionId:entry.definition.id,variantId:variant.id,model:entry.definition.model,origin:"vehicle_detail",colour:variant.colour}}>
        <div className="vehicle-form-fields">
          <label>Locație preferată<select name="location" required>{locations.map(id=><option value={id} key={id}>{locationLabel(id)}</option>)}</select></label>
          <label>Data preferată<input name="date" type="date" min={todayInRomania()} required /></label>
        </div>
      </VehicleEnquiryForm>
    </ModalFrame>}
  </>;
}
