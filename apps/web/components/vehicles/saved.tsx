"use client";
import Link from "next/link";
import { useState } from "react";
import { Bike,Scale,X } from "lucide-react";
import { universes } from "../../lib/adventure";
import { segmentsLabel,vehicleModelPath,vehiclesPath } from "../../lib/vehicles/config";
import { vehicleRepository } from "../../lib/vehicles/data";
import { mainVariant,techFields } from "../../lib/vehicles/query";
import { SavedListsStatus } from "../account/account-list-sync";
import { PersonalArea } from "../account/personal-area";
import { useShop } from "../shop/shop-provider";
import { Photo } from "../visuals";
import { CommercialAction } from "./actions";
import { ShowroomPrice,statusLabel,titleFor } from "./pricing";
import { VehicleCard } from "./card";

const resolve=(ids:readonly string[])=>ids.flatMap(id=>{const item=vehicleRepository.byId(id);return item?[item]:[];});
export function CompareTray({hideEmpty=false}:{hideEmpty?:boolean}={}){
  const {vehicleComparison,toggleVehicleComparison}=useShop();
  const models=resolve(vehicleComparison);
  if(hideEmpty&&!models.length)return null;
  return <aside className="vehicle-compare-tray vehicle-panel" data-active={models.length>0||undefined} aria-label="Selecție de comparație">
    <div><Bike aria-hidden="true" /><strong>Compară modele ({models.length}/3)</strong></div>
    {models.length?<ul>{models.map(entry=><li key={entry.definition.id}>
      <span><Photo file={entry.definition.image} sizes="50px" /></span>{titleFor(entry)}
      <button type="button" aria-label={"Elimină "+titleFor(entry)} onClick={()=>toggleVehicleComparison(entry.definition.id)}><X aria-hidden="true" /></button></li>)}</ul>
      :<p>Alege până la trei modele din listă.</p>}
    <Link href={vehiclesPath+"/compara"} className="vehicle-button outline"><Scale aria-hidden="true" />Compară acum</Link>
  </aside>;
}

export function SavedVehicles({comparison=false}:{comparison?:boolean}){
  const {vehicleComparison,favorites,favoritesReady,toggleVehicleComparison}=useShop();
  const models=resolve(comparison?vehicleComparison:favorites.filter(id=>id.startsWith("vehicle:")).map(id=>id.slice("vehicle:".length)));
  const [highlight,setHighlight]=useState(false);
  const common=[["An model",(n:number)=>models[n].definition.year],["Segment",(n:number)=>segmentsLabel(models[n].definition.universe,models[n].definition.segment)],["Disponibilitate",(n:number)=>statusLabel(mainVariant(models[n].listing))]] as const;

  if (!comparison) return <PersonalArea pathname="/vehicule/favorite" title="Vehicule favorite"
    description="Datele și imaginile modelelor sunt demonstrative."
    actions={<Link className="site-action" href="/favorite">Produse favorite</Link>}>
    <SavedListsStatus />
    {favoritesReady && (models.length > 0 ? <ul className="vehicle-grid">{models.map(item => <li key={item.definition.id}><VehicleCard entry={item} /></li>)}</ul>
      : <section className="site-panel personal-panel personal-access">
        <span className="personal-icon"><Bike aria-hidden="true" /></span>
        <h2 className="site-section-title">Niciun vehicul favorit</h2>
        <Link className="site-action site-action-primary" href={vehiclesPath}>Explorează modelele</Link>
      </section>)}
    <CompareTray />
  </PersonalArea>;

  return <main id="continut" className="vehicle-page vehicle-wrap vehicle-secondary">
    <Link className="vehicle-text" href={vehiclesPath}>← Toate vehiculele</Link>
    <h1 className="vehicle-title">Compară vehicule</h1>
    <p className="vehicle-note">Date și imagini demonstrative.</p>
    {!models.length&&<section className="vehicle-panel vehicle-empty"><h2>Nu ai ales vehicule de comparat</h2>
      <Link className="vehicle-button primary" href={vehiclesPath}>Explorează modelele</Link></section>}
    {models.length>0&&<>
      <label className="vehicle-highlight"><input type="checkbox" checked={highlight} onChange={event=>setHighlight(event.target.checked)} />Evidențiază diferențele</label>
      <div className="vehicle-comparison" tabIndex={0} aria-label="Tabel comparație vehicule">
        <table><thead><tr><th scope="col">Model</th>{models.map(entry=><th scope="col" key={entry.definition.id}><Link href={vehicleModelPath(entry.brand.slug,entry.definition.slug)}><span className="vehicle-comparison-photo"><Photo file={entry.definition.image} sizes="28vw" /></span>{titleFor(entry)}</Link>
          <button type="button" className="vehicle-text" onClick={()=>toggleVehicleComparison(entry.definition.id)}>Elimină din comparație</button></th>)}</tr></thead>
          <tbody>
            <tr><th scope="row">Preț</th>{models.map(entry=><td key={entry.definition.id}><ShowroomPrice price={entry.listing.price} /></td>)}</tr>
            {common.map(([name,get])=><tr key={name} data-difference={highlight&&new Set(models.map((_,index)=>get(index))).size>1}><th scope="row">{name}</th>{models.map((entry,index)=><td key={entry.definition.id}>{get(index)}</td>)}</tr>)}
            {universes.filter(universe=>models.some(item=>item.definition.universe===universe.slug)).map(universe=>{
              const cohort=models.filter(item=>item.definition.universe===universe.slug);
              const attributes=[...new Set(cohort.flatMap(item=>Object.keys(item.definition.specs)))];
              return <SpecificationRows key={universe.slug} universe={universe.name} cohort={universe.slug} attributes={attributes} models={models} highlight={highlight} />;
            })}
            <tr><th scope="row">Accesorii / Garanție</th>{models.map(entry=><td key={entry.definition.id}><Link href={vehicleModelPath(entry.brand.slug,entry.definition.slug)+"#accesorii"}>Vezi accesoriile</Link><p>Garanție de verificat</p></td>)}</tr>
            <tr><th scope="row">Solicitare</th>{models.map(entry=><td key={entry.definition.id}><CommercialAction entry={entry} /></td>)}</tr>
          </tbody>
        </table>
      </div>
    </>}
  </main>;
}
function SpecificationRows({universe,cohort,attributes,models,highlight}:{universe:string;cohort:string;attributes:string[];models:ReturnType<typeof resolve>;highlight:boolean}){
  return <>{attributes.map(key=>{
    const field=techFields[key as keyof typeof techFields];
    const values=models.map(entry=>entry.definition.universe===cohort?entry.definition.specs[key]:undefined);
    return <tr key={key} data-difference={highlight&&new Set(values.filter(value=>value!==undefined)).size>1}><th scope="row">{field?.[0]??key}<small>{universe}</small></th>
      {models.map((entry,index)=><td key={entry.definition.id}>{entry.definition.universe!==cohort?"—":values[index]===undefined?"Informație indisponibilă":values[index]+(field?.[1]?" "+field[1]:"")}</td>)}</tr>;
  })}</>;
}
