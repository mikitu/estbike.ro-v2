"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Box, Check, Clock3, Headphones, Heart, Layers3, RefreshCcw, ShieldCheck, Target, Truck, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { kitLevels, type Level } from "../../lib/kit/config";
import { itemName, itemPrice, type calculateKit, type KitItem } from "../../lib/kit/recommend";
import { availabilityLabels, formatMoney, productHref } from "../../lib/shop/types";
import { CatalogueRating } from "../shop/catalogue-product-card";
import { useShop } from "../shop/shop-provider";
import { Photo } from "../visuals";

export type Results = ReturnType<typeof calculateKit>;
export function KitCard({ item, onChange, onOwned, onRemove }: { item: KitItem; onChange: () => void; onOwned: () => void; onRemove?: () => void }) {
  const { isFavorite,toggleFavorite,ready } = useShop();
  const product = item.candidate?.product;
  const favorite = product ? isFavorite(product.id) : false;
  const image = item.variant?.image ?? product?.primaryImage;
  const available = item.variant?.availability ?? product?.availability;
  return <article className={"kit-card"+(item.owned || !product ? " kit-card-empty" : "")}>
    {product && image && !item.owned ? <>
      <Link href={productHref(product.slug)} className="kit-product-link">
        <div className="kit-product-photo"><Photo file={image} alt="" sizes="(max-width: 680px) 43vw, (max-width: 950px) 25vw, 16vw" /></div>
        <span className="kit-slot-label">{item.slot.label}</span><h3>{product.name}</h3>
        {product.reviewCount > 0 && <CatalogueRating rating={product.averageRating} reviews={product.reviewCount} />}
      </Link>
      {product.isBestseller && <span className="kit-product-badge">Bestseller</span>}
      <button type="button" className="kit-heart" onClick={()=>toggleFavorite(product.id)} disabled={!ready} aria-pressed={favorite}
        aria-label={(favorite ? "Elimină din favorite " : "Adaugă la favorite ") + product.name}><Heart fill={favorite?"currentColor":"none"} aria-hidden="true" /></button>
      <strong className="kit-card-price">{formatMoney(itemPrice(item))}</strong>
      <p className="kit-card-note">{item.variant ? [item.variant.size,item.variant.colour].filter(Boolean).join(" · ") : product.variants.length ? "Alege mărimea și culoarea" : available ? availabilityLabels[available] : ""}</p>
      {item.variant && available && <p className="kit-card-note">{availabilityLabels[available]}</p>}
      {(item.issue || item.candidate?.fit) && <p className="kit-card-note" data-warning={Boolean(item.issue)}>{item.issue ?? item.candidate?.fit?.label}</p>}
    </> : <><span className="kit-slot-label">{item.slot.label}</span><h3>{item.owned ? "Deja în echipamentul tău" : "Echipament lipsă"}</h3>
      {item.owned ? <Check aria-hidden="true" className="kit-empty-icon" /> : <p>{item.issue}</p>}</>}
    <div className="kit-card-actions">
      <button className="kit-change" type="button" aria-label={"Schimbă " + item.slot.label} onClick={onChange}><RefreshCcw aria-hidden="true" />Schimbă</button>
      {item.slot.id !== "origin" && <label className="kit-owned"><input type="checkbox" checked={item.owned} onChange={onOwned} />Am deja</label>}
      {onRemove && <button type="button" className="kit-card-remove" onClick={onRemove}>Elimină</button>}
    </div>
  </article>;
}

export function Segment({ children, model }: { children: ReactNode; model?: string }) {
  return <div className="kit-segment" role="group" aria-label={model}>{children}</div>;
}

const levelDetails = {
  premium: ["Kit Premium","Prioritizează caracteristicile suplimentare disponibile în catalog."],
  balanced: ["Kit Balanced","Echilibrează potrivirea cu activitatea, sezonul și bugetul."],
  budget: ["Kit Budget","Alege produsele eligibile cu costul cel mai mic."],
};
export function KitAlternative({ result, reference, level, image, activity, onApply }: {
  result: Results; reference: Results; level: Level; image: string; activity: string; onApply: () => void;
}) {
  const difference = result.total - reference.total;
  return <div className="kit-alternative kit-panel">
    <div className="kit-alternative-intro"><Photo file={image} sizes="(max-width: 680px) 88vw, 35vw" /><div><h3>{levelDetails[level][0]}<br />{activity}</h3><p>{levelDetails[level][1]}</p></div></div>
    <ul className="kit-thumbs">{result.included.slice(0,5).map(({slot,candidate}) => candidate && <li key={slot.id}><Photo file={candidate.product.primaryImage} alt={candidate.product.name} sizes="(max-width: 680px) 18vw, 9vw" /></li>)}</ul>
    <div className="kit-alternative-total"><strong>{formatMoney(result.total)}</strong>
      <small>{difference === 0 ? "Același total" : (difference > 0 ? "+" : "−") + formatMoney(Math.abs(difference)) + " față de kit-ul curent"}</small>
      {result.missing.length > 0 && <small>Selecție incompletă</small>}
      <button className="kit-button primary" type="button" onClick={onApply}>Vezi kit-ul <ArrowRight aria-hidden="true" /></button></div>
  </div>;
}

export function KitComparison({ current, alternatives }: { current: Results; alternatives: { level: Level; result: Results }[] }) {
  const all = [{ label:"Kit-ul tău", result:current },...alternatives.map(({level,result})=>({ label:kitLevels.find(([id])=>id===level)?.[1] ?? level,result }))];
  const slots = [...new Map(all.flatMap(({result})=>result.items.map(item=>[item.slot.id,item.slot] as const))).values()];
  return <div className="kit-compare" tabIndex={0} aria-label="Comparație kit-uri">
    <table><thead><tr><th scope="col">Echipament</th>{all.map(({label})=><th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>
        <tr><th scope="row">Total</th>{all.map(({label,result})=><td key={label}>{formatMoney(result.total)}</td>)}</tr>
        <tr><th scope="row">Buget</th>{all.map(({label,result})=><td key={label}>{result.difference > 0 ? "+" : "−"}{formatMoney(Math.abs(result.difference))}</td>)}</tr>
        <tr><th scope="row">Produse · sloturi lipsă</th>{all.map(({label,result})=><td key={label}>{result.included.length} · {result.missing.length}</td>)}</tr>
        {slots.map(slot=><tr key={slot.id}><th scope="row">{slot.label} <small>{slot.required?"Obligatoriu":"Opțional"}</small></th>{all.map(({label,result})=>{
          const item=result.items.find(item=>item.slot.id===slot.id);
          return <td key={label}>{item ? itemName(item) : "—"}
            {item && !item.owned && item.candidate && <small>{item.issue ?? availabilityLabels[item.variant?.availability ?? item.candidate.product.availability]} {item.candidate.fit?.label}</small>}
            {item?.candidate?.reasons.map(reason=><small key={reason}>{reason}</small>)}</td>;
        })}</tr>)}
      </tbody></table>
  </div>;
}

const shopBenefits = [[ShieldCheck,"Consultanță","specializată"],[Truck,"Livrare","în România"],[Box,"Retur","condițiile magazinului"],[BadgeCheck,"Branduri","din catalog"],[Wrench,"Verificarea","compatibilității"]] as const;
const whyBenefits = [[Target,"Personalizat","Pe stilul tău de riding."],[Layers3,"Alegere informată","Opțiuni în funcție de activitate."],[Clock3,"Economisești timp","Echipamentul într-un singur loc."],[Headphones,"Consultanță specializată","Poți cere ajutorul echipei EST BIKE."]] as const;

export function KitBenefits({ why = false }: { why?: boolean }) {
  const items=why?whyBenefits:shopBenefits;
  return <ul className={why?"kit-why-list":"kit-benefits"}>{items.map(([Icon,title,description])=><li key={title}><Icon aria-hidden="true" /><div><strong>{title}</strong><span>{description}</span></div></li>)}</ul>;
}

export function KitHero() {
  return <section className="kit-hero">
    <Photo file="hero/build-your-kit-hero.webp" sizes="100vw" preload alt="Motocicletă cu bagaje, cască și cizme pe o creastă de munte la apus" />
    <div className="kit-wrap"><p className="eyebrow">Build Your Kit</p><h1>Echipamentul<br />potrivit pentru<br />aventura ta.</h1>
      <span className="kit-brush" aria-hidden="true" /><p>Configurează un kit complet, adaptat stilului tău de riding, sezonului și bugetului. Simplu, rapid, personalizat.</p></div>
  </section>;
}

export function KitConsultationBanner({ onConsult }: { onConsult: () => void }) {
  return <section className="kit-closing"><Photo file="hero/adventure-hub-hero.webp" sizes="100vw" />
    <div className="kit-wrap"><h2>Ai nevoie de ajutor<br />în alegerea kit-ului?</h2>
      <p>Discută cu specialiștii noștri și primești recomandări personalizate pentru următoarea ta aventură.</p>
      <button className="button button-outline" type="button" onClick={onConsult}><Headphones aria-hidden="true" />Consultanță specializată<ArrowRight aria-hidden="true" /></button>
    </div>
  </section>;
}
