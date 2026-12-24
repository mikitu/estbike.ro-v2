"use client";

import Link from "next/link";
import { Bookmark, Copy, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { universes } from "../../lib/adventure";
import { vehicleRepository } from "../../lib/vehicles/data";
import { kitPath, savedKitsPath } from "../../lib/kit/config";
import { calculateKit } from "../../lib/kit/recommend";
import { trackKit, type SavedKit } from "../../lib/kit/state";
import { deleteKit, saveKit, useKitStorage } from "../../lib/kit/storage";
import { formatMoney } from "../../lib/shop/types";
import { useGarageData } from "../service/garage-store";
import { SavedListsStatus } from "../account/account-list-sync";
import { PersonalArea } from "../account/personal-area";
import { ConfirmBasket } from "./dialogs";

export function SavedKits() {
  const { saved, ready }=useKitStorage();
  const { vehicles }=useGarageData();
  const [dialog,setDialog]=useState<SavedKit>();
  const [message,setMessage]=useState("");
  const vehicle=vehicles.find(item=>item.id===dialog?.config.vehicleId)??(dialog?.config.definitionId?vehicleRepository.byId(dialog.config.definitionId)?.definition:undefined);

  return <PersonalArea pathname={savedKitsPath} title="Kit-urile mele"
    description="Prețurile se actualizează la redeschidere."
    actions={<Link className="site-action" href={kitPath}>Deschide Build Your Kit</Link>}>
    <SavedListsStatus />
    {message&&<p className="kit-notice" role="status">{message}</p>}
    {ready && !saved.length&&<div className="site-panel kit-saved-empty"><Bookmark aria-hidden="true" /><p>Kit-urile salvate vor apărea aici.</p>
      <Link className="site-action site-action-primary" href={kitPath}>Configurează un kit</Link></div>}
    <ul>{saved.map(item=>{
      const result=calculateKit(item.config,vehicles.find(vehicle=>vehicle.id===item.config.vehicleId)??(item.config.definitionId?vehicleRepository.byId(item.config.definitionId)?.definition:undefined));
      const universe=universes.find(universe=>universe.slug===item.config.universe)?.name;
      return <li key={item.id} className="site-panel kit-saved-row"><div><h2>{item.name}</h2><p>{universe} · {formatMoney(result.total)}</p>
        <small>{result.total!==item.total?"Total recalculat din catalog. ": ""}{result.missing.length ? result.missing.length+" sloturi obligatorii de verificat." : "Date demonstrative."}</small></div>
        <div className="kit-saved-actions">
          <Link className="site-action site-action-primary" href={kitPath+"?salvat="+encodeURIComponent(item.id)+"&sursa=customer_account"}>Deschide și editează</Link>
          <button className="site-action" type="button" onClick={()=>setDialog(item)}><ShoppingCart aria-hidden="true" />Adaugă în coș</button>
          <button className="site-action" type="button" onClick={()=>setMessage(saveKit({...item,id:crypto.randomUUID(),name:(item.name.slice(0,60)+" · copie"),updatedAt:new Date().toISOString()})?"Kit-ul a fost duplicat.":"Kit-ul nu a putut fi duplicat.")}><Copy aria-hidden="true" />Duplică</button>
          <button className="site-action" type="button" onClick={()=>{if(window.confirm("Ștergi kit-ul „"+item.name+"”?"))setMessage(deleteKit(item.id)?"Kit-ul a fost șters.":"Kit-ul nu a putut fi șters.");}}><Trash2 aria-hidden="true" />Șterge</button>
        </div></li>;
    })}</ul>
    {dialog&&<ConfirmBasket config={dialog.config} vehicle={vehicle} update={config=>{
      saveKit({...dialog,config,total:calculateKit(config,vehicle).total,updatedAt:new Date().toISOString()});
      trackKit("added",config.universe,"customer_account");
    }} close={()=>setDialog(undefined)} />}
  </PersonalArea>;
}
