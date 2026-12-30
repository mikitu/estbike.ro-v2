"use client";
import Image from "next/image";
import Link from "next/link";
import { Check, FileText, Home, Info, Layers, MapPin, ShieldCheck } from "lucide-react";
import { useEffect,useState } from "react";
import { kitHref } from "../../lib/kit/config";
import { serviceHref } from "../../lib/service/config";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { segmentsLabel } from "../../lib/vehicles/config";
import { convertVehiclePrice,formatVehiclePrice,showroomExchangeRate } from "../../lib/vehicles/currency";
import { pickVehicleVariant,suzukiDefinitionId,suzukiGallery } from "../../lib/vehicles/detail-data";
import type { VehicleCurrency, VehicleEntry, VehiclePrice, VehicleVariant } from "../../lib/vehicles/types";
import { useGarageVehicles } from "../service/garage-store";
import { ProductGallery } from "../shop/product-gallery";
import { ArrowLink, Photo } from "../visuals";
import { ModalFrame } from "../modal-frame";
import { CommercialAction,TestRideAction,VehicleCompare,VehicleFavorite } from "./actions";
import { locationLabel,statusLabel,titleFor } from "./pricing";
import { DetailAccessories } from "./detail-accessories";
import { KeySpecs,TechnicalSpecs } from "./detail-specs";
import { ShowroomClosing } from "./showroom-closing";
import "./vehicle-detail.css";

const tabs=[["prezentare","Prezentare"],["specificatii","Specificații tehnice"],["tehnologii","Echipare & tehnologii"],["accesorii","Accesorii OEM"],["documente","Documente"],["service","Service & garanție"]] as const;
type TabId=typeof tabs[number][0];
const tabId=(value?:string)=>tabs.find(([id])=>id===value)?.[0]??"prezentare";

function DetailPrice({price,currency}:{price?:VehiclePrice;currency?:VehicleCurrency}){
  const [info,setInfo]=useState(false);
  const display=currency??price?.currency;
  const converted=price&&display&&display!==price.currency;
  const rate=(showroomExchangeRate.units/showroomExchangeRate.scale).toLocaleString("ro-RO",{minimumFractionDigits:2,maximumFractionDigits:4});
  return <div className="vd-price">
    <div>{price?.original&&price.original>price.amount?<s>{formatVehiclePrice(convertVehiclePrice({...price,amount:price.original},display??price.currency),display??price.currency)}</s>:null}
      <strong>{price&&display?(converted?"≈ ":"")+formatVehiclePrice(convertVehiclePrice(price,display),display):"Preț la cerere"}</strong>
      {price?.vat==="included"&&<small>TVA inclus</small>}</div>
    {price?.currency==="EUR"&&<div className="vd-conversion">
      <b>{converted?formatVehiclePrice(price.amount,price.currency):"≈ "+formatVehiclePrice(convertVehiclePrice(price,"RON"),"RON")}</b>
      <button className="vd-rate" onClick={()=>setInfo(true)} type="button" aria-label="Detalii curs de schimb">1 € ≈ {rate} lei <Info aria-hidden="true" /></button></div>}
    {info&&<ModalFrame title="Conversie estimativă" className="vehicle-dialog" close={()=>setInfo(false)}>
      <p>Prețul în euro este convertit în lei folosind rata demonstrativă configurată, 1 € ≈ {rate} lei.</p>
      <p>Data de referință {new Intl.DateTimeFormat("ro-RO",{dateStyle:"long",timeZone:"UTC"}).format(new Date(showroomExchangeRate.effectiveAt))}. Valoarea în lei este orientativă.</p>
    </ModalFrame>}
  </div>;
}

function Gallery({entry,variant,brandHref}:{entry:VehicleEntry;variant:VehicleVariant;brandHref:string}){
  const {definition,brand}=entry;
  const reference=definition.id===suzukiDefinitionId;
  const images=reference?suzukiGallery:definition.gallery.map(src=>({src,alt:"Imagine ilustrativă · "+titleFor(entry)}));
  const variantImage=variant.image&&variant.image!==images[0]?.src?variant.image:undefined;
  const slides=variantImage?[{src:variantImage,alt:titleFor(entry)+" · "+variant.colour},...images.slice(1).filter(image=>image.src!==variantImage)]:images;
  return <div className="vd-gallery">
    <Link className="vd-make" href={brandHref} aria-label={"Vezi modelele "+brand.name}>
      {brand.logo?<Image unoptimized={brand.logo.startsWith("showroom/")} src={"/assets/"+brand.logo} alt={brand.name} width={281} height={60} />:<span>{brand.name}</span>}
    </Link>
    <ProductGallery key={variant.id} images={slides} name={titleFor(entry)} onImage={()=>trackVehicle("gallery-image",{model:definition.id})} onFullscreen={()=>trackVehicle("gallery-open",{model:definition.id})} />
  </div>;
}

function Overview({entry,variant}:{entry:VehicleEntry;variant:VehicleVariant}){
  const {definition}=entry;
  const details=definition.detail;
  return <>
    <div className="vd-overview">
      <div><h2 className="vd-heading">{details?.overviewTitle??"Prezentarea modelului"}</h2><p>{details?.introduction??definition.description}</p></div>
      <div className="vd-overview-photo"><Photo file={details?.actionImage??variant.image??definition.image} sizes="(max-width: 690px) 92vw, 34vw" alt={details?.actionImage?"Motocicletă de aventură pe un drum montan":"Imagine ilustrativă de model"} /></div>
      <ul>{(details?.highlights??[segmentsLabel(definition.universe,definition.segment),variant.year,statusLabel(variant)]).map(item=><li key={item}><Check aria-hidden="true" />{item}</li>)}</ul>
    </div>
    <DetailAccessories key={variant.id} entry={entry} variant={variant} />
  </>;
}

/** Select a model year independently from the configurations offered in that year. */
export function ModelDetails({entry,criteria,initialTab,initialSelection,displayCurrency,brandHref,listHref,requestQuote}:{entry:VehicleEntry;requestQuote?:boolean;displayCurrency?:VehicleCurrency;brandHref:string;listHref:string;criteria?:{id?:string;year?:string;colour?:string};initialTab?:string;initialSelection?:string}){
  const {definition,listing,brand}=entry;
  const owned=useGarageVehicles().find(item=>item.definitionId===definition.id);
  const [id,setId]=useState(()=>pickVehicleVariant(listing.variants,listing.primaryVariantId,criteria).id);
  const [tab,setTab]=useState<TabId>(tabId(initialTab));
  const variant=pickVehicleVariant(listing.variants,listing.primaryVariantId,{id});
  const years = [...new Set(listing.variants.map(item => item.year))];
  const configurations = listing.isDemo ? listing.variants : listing.variants.filter(item => item.year === variant.year);
  const configurationLabel = listing.isDemo ? "Variantă și culoare" : "Configurație";
  const spec={...definition.specs,...variant.specs};
  const situation={definitie:definition.id,varianta:variant.id,garaj:owned?.id,vehicul:definition.type};
  const testRide=Boolean(definition.testRideLocationIds?.length);
  const selectedPrice=variant.price??listing.price;
  const kit=kitHref({univers:definition.universe,vehicleId:owned?.id,vehicleDefinitionId:definition.id,vehicleVariantId:variant.id,sursa:"vehicle_discovery"});
  const shownDocuments=definition.documents?.filter(item=>item.publicationStatus==="verified"&&Boolean(item.url)&&(!item.year||item.year===variant.year)&&(!item.variantIds||item.variantIds.includes(variant.id)))??[];
  useEffect(()=>{
    trackVehicle("model",{model:definition.id,universe:definition.universe});
    const onHash=()=>{ const key=location.hash.slice(1); if(tabs.some(([id])=>id===key))setTab(tabId(key)); };
    onHash();
    window.addEventListener("hashchange",onHash);
    return ()=>window.removeEventListener("hashchange",onHash);
  },[definition.id,definition.universe]);

  /** Keep the chosen ID and year in sync for deep links, documents and quote requests. */
  function selectVariant(selected: VehicleVariant){
    setId(selected.id);
    trackVehicle("variant",{model:definition.id,universe:definition.universe});
    const url=new URL(window.location.href);
    url.searchParams.set("varianta",selected.id);
    url.searchParams.set("an",selected.year);
    if(selected.colourId)url.searchParams.set("culoare",selected.colourId);else url.searchParams.delete("culoare");
    window.history.replaceState(null,"",url);
  }
  function selectTab(next:TabId){
    setTab(next);
    if(next==="specificatii"||next==="accesorii"||next==="service")trackVehicle(next==="specificatii"?"specs":next==="accesorii"?"accessories":"service",{model:definition.id});
    const url=new URL(window.location.href);
    url.hash=next;
    window.history.replaceState(null,"",url);
  }

  return <main id="continut" className="vehicle-page vd-page">
    <div className="vehicle-wrap vd-shell">
      <nav className="vd-breadcrumb" aria-label="Navigație contextuală">
        <Link href="/" aria-label="Acasă"><Home aria-hidden="true" /></Link><Link href={listHref}>Vehicule</Link><Link href={brandHref}>{brand.name}</Link><span aria-current="page">{definition.model}</span>
      </nav>
      <div className="vd-layout">
        <div className="vd-media"><Gallery entry={entry} variant={variant} brandHref={brandHref} /><KeySpecs universe={definition.universe} specs={spec} /></div>
        <section className="vd-commercial" aria-label="Informații comerciale">
          <div className="vd-badges">{definition.id===suzukiDefinitionId&&<span>Model demo</span>}<span>{variant.year}</span><span>{segmentsLabel(definition.universe,definition.segment)}</span></div>
          <h1>{definition.model}</h1><p className="vd-intro">{definition.detail?.summary??definition.description}</p>
          <div className="vd-interactions"><VehicleCompare entry={entry} inline /><VehicleFavorite entry={entry} labelled /><Link className="vd-interaction" href="/vehicule/compara">Vezi comparația</Link></div>
          <DetailPrice price={selectedPrice} currency={displayCurrency} />
          <div className="vd-availability">
            <strong data-status={variant.availability}>{statusLabel(variant)}</strong>
            {listing.isDemo&&<p>Disponibilitate demonstrativă</p>}
            {variant.locationIds.length>0&&<div><MapPin aria-hidden="true" />{variant.locationIds.map(location=>location==="furnizor"?<span key={location}>Furnizor · de confirmat</span>:<Link key={location} href="/#magazine">{locationLabel(location)}</Link>)}</div>}
          </div>
          {listing.isDemo&&listing.variants.length>1&&<fieldset className="vd-colours"><legend>Culoare</legend><div>
            {listing.variants.map(option=><button key={option.id} type="button" aria-pressed={variant.id===option.id} onClick={()=>selectVariant(option)}>
              <span className="vd-colour-image"><Photo file={option.image??definition.image} sizes="(max-width: 690px) 28vw, 11vw" /></span>
              <span>{option.colour}</span>
            </button>)}
          </div></fieldset>}
          {!listing.isDemo && years.length > 1 && <label className="vd-variant-select">An model
            <select aria-label="An model" value={variant.year} onChange={event=>{
              const chosen = listing.variants.find(item => item.year === event.target.value);
              if (chosen) selectVariant(chosen);
            }}>
              {years.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>}
          {configurations.length > 1 && <label className="vd-variant-select">{configurationLabel}
            <select aria-label={configurationLabel} value={variant.id} onChange={event=>{
              const chosen = configurations.find(item => item.id === event.target.value);
              if (chosen) selectVariant(chosen);
            }}>
              {configurations.map(item => <option key={item.id} value={item.id}>
                {(listing.isDemo ? [item.version,item.colour,item.year] : [item.version,item.colour]).filter(Boolean).join(" · ")}
              </option>)}
            </select>
          </label>}
          <div className="vd-actions">
            <CommercialAction entry={entry} variant={variant} detailed requestQuote={requestQuote} />
            <Link className="vehicle-button outline" href={kit} onClick={()=>trackVehicle("kit",{model:definition.id})}><Layers aria-hidden="true" />Configurează echipamentul</Link>
            {testRide&&<TestRideAction entry={entry} variant={variant} />}
            {owned&&<Link className="vehicle-button outline" href={"/my-garage/vehicule/"+encodeURIComponent(owned.id)}>Vezi în My Garage</Link>}
          </div>
        </section>
      </div>
      <div className="vd-information">
        <div className="vd-tabs" role="tablist" aria-label="Informații despre vehicul" onKeyDown={event=>{
          const current=tabs.findIndex(([id])=>id===tab);
          const next=event.key==="ArrowRight"?(current+1)%tabs.length:event.key==="ArrowLeft"?(current+tabs.length-1)%tabs.length:event.key==="Home"?0:event.key==="End"?tabs.length-1:undefined;
          if(next===undefined)return;
          event.preventDefault();selectTab(tabs[next][0]);event.currentTarget.querySelectorAll("button")[next]?.focus();
        }}>
          {tabs.map(([key,label])=><button type="button" role="tab" key={key} id={"vd-tab-"+key} aria-controls={"vd-panel-"+key} tabIndex={key===tab?0:-1} aria-selected={key===tab} onClick={()=>selectTab(key)}>{label}</button>)}
        </div>
        {tabs.map(([key])=><section key={key} id={"vd-panel-"+key} role="tabpanel" aria-labelledby={"vd-tab-"+key} tabIndex={0} hidden={key!==tab}>
          {key==="prezentare"&&<Overview entry={entry} variant={variant} />}
          {key==="specificatii"&&<><h2 className="vd-heading">Specificații tehnice</h2><p className="vehicle-note">{listing.isDemo?"Date tehnice demonstrative pentru versiunea selectată.":Object.keys(spec).length?"Datele pot varia în funcție de echipare.":"Specificațiile tehnice sunt în curs de verificare."}</p><TechnicalSpecs specs={spec} /></>}
          {key==="tehnologii"&&<><h2 className="vd-heading">Echipare & tehnologii</h2>
            {definition.detail?.features.length?<div className="vd-feature-grid">{definition.detail.features.filter(item=>!item.variantIds||item.variantIds.includes(variant.id)).map(item=><article className="vehicle-panel" key={item.title}>
              {item.image&&<div><Photo file={item.image} sizes="(max-width: 690px) 90vw, 31vw" /></div>}<h3>{item.title}</h3><p>{item.description}</p></article>)}</div>:<p className="vehicle-panel vd-empty">Informațiile despre echiparea acestei versiuni sunt în curs de confirmare.</p>}
          </>}
          {key==="accesorii"&&<DetailAccessories entry={entry} variant={variant} full initialSelection={initialSelection} />}
          {key==="documente"&&<><h2 className="vd-heading">Documente</h2>
            {shownDocuments.length?<ul>{shownDocuments.map(item=><li className="vehicle-panel vd-empty" key={item.id}><FileText aria-hidden="true" /> <strong>{item.title}</strong>
              <p>{[item.documentType,brand.name,item.year,item.language,item.version,item.fileSize].filter(Boolean).join(" · ")}</p>
              <a href={item.url} onClick={()=>trackVehicle("document-view",{model:definition.id})}>Deschide documentul</a> · <a href={item.url} download onClick={()=>trackVehicle("document-download",{model:definition.id})}>Descarcă documentul</a></li>)}</ul>:<p className="vehicle-panel vd-empty"><FileText aria-hidden="true" /> Documentele aprobate pentru această versiune sunt în pregătire.</p>}
          </>}
          {key==="service"&&<><h2 className="vd-heading">Service & garanție</h2>
            <p className="vehicle-panel vd-empty"><ShieldCheck aria-hidden="true"/> Operațiunile disponibile și condițiile de garanție se confirmă pentru model, an și versiune.</p>
            <div className="vehicle-detail-links">
              <ArrowLink href={serviceHref("programare",situation)}>Solicită programare service</ArrowLink>
              <ArrowLink href={serviceHref("cerere-produs",situation)}>Întreabă despre întreținere</ArrowLink>
              <ArrowLink href={serviceHref("piese-consumabile",{univers:definition.universe})}>Vezi piesele și consumabilele</ArrowLink>
            </div>
          </>}
        </section>)}
      </div>
    </div>
    <ShowroomClosing universe={definition.universe} definitionId={definition.id} />
  </main>;
}
