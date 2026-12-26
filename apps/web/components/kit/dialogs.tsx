"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { calculateKit, itemPrice, kitBasketError, type Candidate, type KitItem } from "../../lib/kit/recommend";
import type { KitChoice, KitConfig } from "../../lib/kit/state";
import { serviceHref } from "../../lib/service/config";
import { serviceRequestRepository, validServicePhone, type SavedVehicle, type VehicleSnapshot } from "../../lib/service/requests";
import { addBasketSelections } from "../../lib/shop/store";
import { availabilityLabels, formatMoney, normalizeSearch, productHref } from "../../lib/shop/types";
import { ModalFrame } from "../modal-frame";
import { Photo } from "../visuals";
import { useShop } from "../shop/shop-provider";

export function KitDialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  return <ModalFrame title={title} close={close} className="kit-dialog">{children}</ModalFrame>;
}

function Variants({ candidate, selected, onChange }: { candidate: Candidate; selected: string; onChange: (id: string) => void }) {
  return <select aria-label={"Variantă pentru "+candidate.product.name} value={selected} onChange={event=>onChange(event.target.value)}>
    <option value="">Alege mărimea și culoarea</option>
    {candidate.variants.map(variant=><option value={variant.id} key={variant.id}>{[variant.size,variant.colour,formatMoney(variant.price)].filter(Boolean).join(" · ")}</option>)}
  </select>;
}

export function ReplaceProduct({ item, options, total, vehicle, save, close }: {
  item: KitItem; options: readonly Candidate[]; total: number; vehicle?: SavedVehicle; save: (choice: KitChoice) => void; close: () => void;
}) {
  const [query,setQuery]=useState("");
  const [selection,setSelection]=useState(item.candidate?.product.id ?? "");
  const [variantId,setVariantId]=useState(item.variant?.id ?? "");
  const chosen=options.find(option=>option.product.id===selection);
  const variant=chosen?.variants.find(item=>item.id===variantId);
  const price=variant?.price ?? chosen?.price ?? 0;
  const oldPrice=itemPrice(item);
  const delta=price*item.slot.quantity-oldPrice;
  const available=options.filter(item=>item.available && normalizeSearch(item.product.name).includes(normalizeSearch(query.trim())));
  return <KitDialog title={"Schimbă · "+item.slot.label} close={close}>
    <label>Caută produse pentru acest slot<input type="search" value={query} onChange={event=>setQuery(event.target.value)} /></label>
    <div className="kit-replacements">
      {available.length ? available.map(candidate=><button className="kit-replacement" type="button" aria-pressed={selection===candidate.product.id}
        key={candidate.product.id} onClick={()=>{setSelection(candidate.product.id);setVariantId(candidate.product.id===item.candidate?.product.id ? item.variant?.id ?? "" : "");}}>
        <span className="kit-replacement-photo"><Photo file={candidate.product.primaryImage} sizes="90px" /></span><span><strong>{candidate.product.name}</strong>
          <small>{formatMoney(candidate.price)} · {formatMoney(Math.abs(candidate.price*item.slot.quantity-oldPrice))} {candidate.price*item.slot.quantity>=oldPrice?"în plus":"mai puțin"}</small>
          <small>{availabilityLabels[candidate.quote?.availability ?? candidate.product.availability]}{candidate.fit?" · "+candidate.fit.label:""}</small></span></button>) : <p>Nu sunt produse disponibile pentru mărimea sau căutarea curentă. Poți modifica preferințele în configurator.</p>}
    </div>
    {chosen && <div className="kit-dialog-selection">
      <strong>{chosen.product.name}</strong>
      <small>{[...Object.values(chosen.product.attributes).flat(),...chosen.reasons].slice(0,5).join(" · ")}</small>
      <Link href={productHref(chosen.product.slug)}>Detalii produs și ghid de mărimi</Link>
      {chosen.product.variants.length>0 && chosen.variants.length>0 && <Variants candidate={chosen} selected={variantId} onChange={setVariantId} />}
      {chosen.fit && chosen.fit.status!=="verified" && <Link href={serviceHref("compatibilitate",{garaj:vehicle?.id,vehicul:vehicle?.type,produs:chosen.product.slug})}>Solicită verificarea compatibilității</Link>}
      {chosen.fit?.verified?.requiredProductIds?.length ? <small>Piese suplimentare necesare · {chosen.fit.verified.requiredProductIds.join(", ")}</small> : null}
      <p>Total propus <strong>{formatMoney(total+delta)}</strong> ({delta>=0?"+":"−"}{formatMoney(Math.abs(delta))})</p>
    </div>}
    <div className="kit-dialog-actions"><button className="site-action" type="button" onClick={close}>Anulează</button>
      <button className="site-action site-action-primary" type="button" disabled={!chosen?.available || Boolean(chosen?.product.variants.length && !variant)}
        onClick={()=>{if(chosen)save({productId:chosen.product.id,variantId:variant?.id});}}>Confirmă schimbarea</button></div>
  </KitDialog>;
}

export function ConfirmBasket({ config, vehicle, update, close }: { config: KitConfig; vehicle?: VehicleSnapshot; update: (config: KitConfig) => void; close: () => void }) {
  const [pending,setPending]=useState(config);
  const [error,setError]=useState("");
  const { ready }=useShop();
  const result=calculateKit(pending,vehicle);
  const issue=kitBasketError(result,pending);
  const missingVariants=result.included.some(item=>item.candidate?.product.variants.length&&!item.variant);
  function confirm() {
    if(issue||missingVariants)return;
    const failure=addBasketSelections(result.included.flatMap(item=>item.candidate ? [{productId:item.candidate.product.id,variantId:item.variant?.id,quantity:item.slot.quantity}] : []));
    if(failure){setError(failure);return;}
    update(pending);
    close();
  }
  return <KitDialog title="Confirmă kit-ul pentru coș" close={close}>
    <p>Alege variantele disponibile înainte de confirmare. Produsele marcate „Am deja” sunt excluse.</p>
    <ul className="kit-basket-list">{result.included.map(item=>item.candidate && <li key={item.slot.id}><strong>{item.candidate.product.name}</strong><small>{item.slot.label} · {formatMoney(itemPrice(item))}</small>
      {item.candidate.product.variants.length>0 && <Variants candidate={item.candidate} selected={item.variant?.id??""} onChange={id=>{
        const candidate=item.candidate!;setPending({...pending,choices:{...pending.choices,[item.slot.id]:{productId:candidate.product.id,variantId:id||undefined}}});setError("");
      }} />}</li>)}</ul>
    <p>Total kit <strong>{formatMoney(result.total)}</strong></p>
    {(issue||error) && <p role="alert" className="kit-warning">{error||issue}</p>}
    <div className="kit-dialog-actions"><button className="site-action" type="button" onClick={close}>Înapoi</button>
      <button className="site-action site-action-primary" type="button" disabled={Boolean(issue||missingVariants||!ready)} onClick={confirm}>Confirmă și adaugă în coș</button></div>
  </KitDialog>;
}

export function KitConsultation({ config, vehicle, items, close, onSubmit }: {
  config: KitConfig; vehicle?: VehicleSnapshot; items: readonly KitItem[]; close: () => void; onSubmit: () => void;
}) {
  const [method,setMethod]=useState<"phone"|"email">("phone");
  const [error,setError]=useState("");
  const [done,setDone]=useState(false);
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (field: string) => String(data.get(field)??"").trim();
    const name=text("name"),phone=text("phone"),email=text("email");
    if(!name||((method==="phone"||phone)&&!validServicePhone(phone))||(method==="email"&&!email)){setError("Completează numele și datele de contact pentru metoda aleasă.");return;}
    serviceRequestRepository.simulate({
      kind:"kit-consultation",contact:{name,phone,email:email||undefined},preferredContact:method,question:text("question")||undefined,
      config:{universe:config.universe,activity:config.activity,season:config.season,budget:config.budget},vehicle,
      productIds:items.flatMap(item=>item.candidate&&!item.owned?[item.candidate.product.id]:[]),
    });
    onSubmit();
    setDone(true);
  }
  return <KitDialog title="Consultanță specializată" close={close}>
    {done ? <p role="status">Solicitarea demonstrativă a fost simulată. Datele de contact au fost eliminate din formular.</p> :
      <form className="kit-dialog-form" onSubmit={send}>
        <p>Formular demonstrativ. Configurația, produsele și bugetul curent sunt atașate automat solicitării simulate.</p>
        <label>Nume<input name="name" required maxLength={100} /></label>
        <label>Metodă de contact<select value={method} onChange={event=>setMethod(event.target.value==="email"?"email":"phone")}><option value="phone">Telefon</option><option value="email">E-mail</option></select></label>
        <label>Telefon<input type="tel" name="phone" required={method==="phone"} maxLength={26} /></label>
        <label>E-mail<input type="email" name="email" required={method==="email"} maxLength={120} /></label>
        <label>Întrebare (opțional)<textarea name="question" maxLength={600} rows={3} /></label>
        <small>Buget {formatMoney(config.budget)} · {items.filter(item=>item.candidate&&!item.owned).length} produse</small>
        {error&&<p role="alert" className="kit-warning">{error}</p>}
        <button className="site-action site-action-primary" type="submit">Simulează solicitarea</button>
      </form>}
  </KitDialog>;
}
