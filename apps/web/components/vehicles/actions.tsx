"use client";

import { ArrowRight, CalendarDays, Headphones, Heart, Scale } from "lucide-react";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { universes } from "../../lib/adventure";
import { validServicePhone, validPreferredDate, todayInRomania } from "../../lib/service/requests";
import { formatMoney } from "../../lib/shop/types";
import { submitVehicleEnquiry } from "../../lib/vehicles/enquiry";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { transactionLabels } from "../../lib/vehicles/config";
import { ShowroomPrice,titleFor,locationLabel } from "./pricing";
import { mainVariant } from "../../lib/vehicles/query";
import type { VehicleEntry, VehicleVariant } from "../../lib/vehicles/types";
import { ModalFrame } from "../modal-frame";
import { useShop } from "../shop/shop-provider";


export function VehicleFavorite({ entry, labelled = false }: {entry:VehicleEntry;labelled?:boolean}){
  const { favoritesReady,isFavorite,toggleFavorite }=useShop();
  const key="vehicle:"+entry.definition.id;
  return <button className={labelled?"vd-interaction":"vehicle-heart"} aria-label={(isFavorite(key)?"Elimină din favorite ":"Salvează ")+titleFor(entry)} type="button"
    aria-pressed={isFavorite(key)} disabled={!favoritesReady} onClick={()=>{toggleFavorite(key);trackVehicle("favorite",{model:entry.definition.id,universe:entry.definition.universe});}}><Heart aria-hidden="true" fill={isFavorite(key)?"currentColor":"none"} />{labelled&&(isFavorite(key)?"Salvat":"Salvează")}</button>;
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
  const [result,setResult]=useState<{id:string}>();
  const [sending,setSending]=useState(false);
  const pending=useRef(false);
  const retry=useRef<{serialized:string;key:string}>(null);
  const [error,setError]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    const value=(key:string)=>String(fields.get(key)??"").trim();
    const name=value("name"),phone=value("phone"),email=value("email");
    if(type==="test-ride" && !validPreferredDate(value("date"))){setError("Alege o dată începând de astăzi.");return;}
    if(!phone&&!email){setError("Pentru a-ți putea răspunde, avem nevoie de un număr de telefon sau de o adresă de email.");return;}
    if(!name){setError("Introdu numele pentru solicitare.");return;}
    if(phone&&!validServicePhone(phone)){setError("Introdu un număr de telefon valid.");return;}
    if(value("method")==="phone"&&!phone||value("method")==="email"&&!email){setError("Completează datele pentru metoda de contact aleasă.");return;}
    const details={...context,universe:value("universe")||context.universe,activity:value("activity"),experience:value("experience"),
      budget:value("budget"),type:value("vehicleType"),brandPreference:value("brandPreference"),modelPreference:value("modelPreference"),
      preferredMethod:value("method"),requestedDate:value("date"),preferredLocation:value("location")};
    const input={
      enquiryType:type,contact:{name,phone,email:email||undefined},message:value("message")||undefined,
      context:Object.fromEntries(Object.entries(details).filter((entry):entry is [string,string|number]=>entry[1]!==undefined&&entry[1]!=="")),
    };
    if (pending.current) return;
    const serialized=JSON.stringify(input);
    if (retry.current?.serialized!==serialized) retry.current={serialized,key:crypto.randomUUID()};
    pending.current=true;
    setSending(true);
    setError("");
    try {
      const record=await submitVehicleEnquiry(input,retry.current.key);
      if ("error" in record) setError(record.error);
      else {
        setResult(record);
        onSuccess?.(record.id);
      }
    } catch {
      setError("Nu am putut confirma înregistrarea solicitării. Încearcă din nou.");
    } finally {
      pending.current=false;
      setSending(false);
    }
  }

  if(result)return <div role="status" className="vehicle-form-status">
    <strong>Solicitare înregistrată</strong><p>Echipa EST BIKE îți va răspunde folosind datele de contact trimise.</p>
    {type==="test-ride"&&<p>Data și disponibilitatea rămân de confirmat.</p>}<small>Referință {result.id.slice(0,8)}</small>
  </div>;

  return <form className="vehicle-form" onSubmit={submit}>
    {children}
    <label>Ce informații dorești?<textarea name="message" rows={3} maxLength={700} /></label>
    <div className="vehicle-form-fields"><label>Nume<input name="name" autoComplete="name" maxLength={100} /></label>
      <label>Telefon<input name="phone" type="tel" autoComplete="tel" maxLength={25} /></label>
      <label>Adresă de email<input name="email" type="email" autoComplete="email" maxLength={120} /></label>
      {type==="recommendation"&&<label>Metoda de contact<select name="method"><option value="">Oricare</option><option value="phone">Telefon</option><option value="email">Email</option></select></label>}</div>
    {error&&<p role="alert" className="vehicle-error">{error}</p>}
    <button className="vehicle-button primary" type="submit" disabled={sending}>{sending?"Se trimite…":"Trimite solicitarea"} <ArrowRight aria-hidden="true" /></button>
  </form>;
}

export function CommercialAction({entry,variant=mainVariant(entry.listing),detailed=false,configuration,origin,requestQuote=false}:{entry:VehicleEntry;requestQuote?:boolean;variant?:VehicleVariant;detailed?:boolean;origin?:"manufacturer";configuration?:{items:string;subtotal:number}}){
  const [open,setOpen]=useState(requestQuote);
  const listingMode=variant.mode??entry.listing.mode;
  const mode=requestQuote||configuration||listingMode==="direct_purchase"?"quote_required":listingMode;
  const type:EnquiryType=mode==="quote_required"?"quote":mode==="availability_confirmation"?"availability":"information";
  return <><button type="button" className="vehicle-button primary" aria-label={(configuration?"Cere ofertă pentru configurație":transactionLabels[mode])+" · "+titleFor(entry)} onClick={()=>setOpen(true)}>{detailed&&<Headphones aria-hidden="true" />}{configuration?"Cere ofertă pentru configurație":transactionLabels[mode]}<ArrowRight aria-hidden="true" /></button>
    {open&&<ModalFrame title={formIntro[type]} className="vehicle-dialog" close={()=>setOpen(false)}>
        <div className="vehicle-enquiry-context"><strong>{titleFor(entry)}</strong><p>{variant.year} · {variant.version} · {variant.colour}</p>
          <p>{variant.locationIds.map(locationLabel).join(" · ")}</p>{configuration&&<p>Accesorii selectate · {formatMoney(configuration.subtotal)} · potrivire de confirmat unde este necesar.</p>}<ShowroomPrice price={variant.price??entry.listing.price} /></div>
        <VehicleEnquiryForm type={type} context={{
          definitionId:entry.definition.id,listingId:entry.listing.id,variantId:variant.id,universe:entry.definition.universe,manufacturer:entry.brand.name,
          model:entry.definition.model,colour:variant.colour,version:variant.version,year:variant.year,locations:variant.locationIds.join(","),
          price:(variant.price??entry.listing.price)?.amount,currency:(variant.price??entry.listing.price)?.currency,origin:origin??(detailed?"vehicle_detail":"vehicle_discovery"),manufacturerId:entry.brand.id,
          accessories:configuration?.items,accessorySubtotalBani:configuration?.subtotal,
        }} onSuccess={()=>trackVehicle(type==="availability"?"availability":"offer",{model:entry.definition.id,universe:entry.definition.universe})} />
      </ModalFrame>}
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
