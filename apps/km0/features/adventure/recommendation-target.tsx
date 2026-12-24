"use client";

import { useState } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";

const types = {
  product:{kind:"product",label:"Produs"},
  variant:{kind:"sku",label:"Variantă produs"},
  category:{kind:"category",label:"Categorie"},
  vehicle:{kind:"vehicleModel",label:"Model vehicul"},
  configuration:{kind:"vehicle",label:"Configurație vehicul"},
} as const;

export function RecommendationTarget() {
  const [target,setTarget]=useState<keyof typeof types>("product");
  const {kind,label}=types[target];
  return <>
    <label>Registru<select name="target" value={target} onChange={event=>setTarget(event.target.value as keyof typeof types)}>
      {Object.entries(types).map(([value,entry])=><option value={value} key={value}>{entry.label}</option>)}
    </select></label>
    <CataloguePicker key={kind} kind={kind} label={label} name="targetId" combobox/>
  </>;
}
