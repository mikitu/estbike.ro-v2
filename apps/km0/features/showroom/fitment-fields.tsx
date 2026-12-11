"use client";

import { useState } from "react";
import { Package, X } from "lucide-react";
import type { components } from "../../../../packages/contracts/api";
import { IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import type { CatalogueOption } from "../../components/catalogue-combobox";
import { Field, TextField } from "../../components/operations";
import { MediaImage } from "../product-workspace/media-image";
import { fitmentOrigins, fitmentSources, fitmentVerdicts, scopes } from "./fitment-labels";

export type FitmentRecord = components["schemas"]["VehicleFitmentRecord"];
type Directory = components["schemas"]["VehicleFitmentDirectory"];
type Identity = Pick<FitmentRecord,"product"|"productVariantId"|"sku"|"ean"|"brand"|"category"|"image"|"demo">;

function Choice({name,label,options,initial}:{name:string;label:string;options:Record<string,string>;initial:string}) {
  return <label className="km0-field">{label}<select name={name} defaultValue={initial}>
    {Object.entries(options).map(([key,title])=><option key={key} value={key}>{title}</option>)}
  </select></label>;
}

export function FitmentIdentity({item,site,metadata=false}:{item:Identity;site:string;metadata?:boolean}) {
  const image = item.image && !/^(?:\/?assets\/|\/)?categories\//.test(item.image) ? item.image : null;
  return <div className="showroom-identity vehicle-fitment-identity">
    <span className="showroom-image">{image?<MediaImage src={image} site={site}/>:<Package size={18} aria-hidden="true"/>}</span>
    <div><strong>{item.product}</strong>
      {item.sku&&<small>{item.productVariantId?"SKU":"Ref."} {item.sku}</small>}
      {metadata&&<small>{[item.brand,item.category,item.ean&&"EAN "+item.ean].filter(Boolean).join(" · ")}</small>}
      {item.demo&&<small className="demo-tag">Demonstrativ</small>}
    </div>
  </div>;
}

export function FitmentFields({modelId,row,configurations,site}:{
  modelId:string; row?:FitmentRecord; configurations:Directory["configurations"];site:string;
}) {
  const [product,setProduct]=useState<CatalogueOption>();
  const [variant,setVariant]=useState<CatalogueOption>();
  const [scope,setScope]=useState<keyof typeof scopes>(row?.applicability??"configurations");
  const [checked,setChecked]=useState(row?.configurations.map(config=>config.id)??[]);
  const [excluded,setExcluded]=useState(row?.excludedConfigurationIds??[]);
  const years=[...new Set(configurations.map(config=>config.year))];
  const [from,setFrom]=useState(row?.fromYear??years[0]??0);
  const [to,setTo]=useState(row?.toYear??years.at(-1)??0);
  const [components,setComponents]=useState(row?.requiredComponents??[]);
  const [picker,setPicker]=useState(0);
  const applicable=configurations.filter(config=>scope==="configurations"?checked.includes(config.id):
    scope!=="years"||config.year>=from&&config.year<=to);
  const chosen=variant?.productIdentity??product?.productIdentity;
  return <>
    {row?<><input type="hidden" name="productId" value={row.productId}/><input type="hidden" name="productVariantId" value={row.productVariantId??""}/>
      <FitmentIdentity item={row} site={site} metadata/></>:<>
      <CataloguePicker name="productId" label="Produs din catalog" kind="fitmentProduct" scope={modelId}
        onSelection={option=>{setProduct(option);setVariant(undefined);}}/>
      {product&&<CataloguePicker key={product.id} name="productVariantId" label="Variantă comercială (opțional)"
        kind="fitmentSku" required={false} scope={modelId+":"+product.id} onSelection={setVariant}/>}
      {chosen&&<FitmentIdentity item={chosen} site={site} metadata/>}
    </>}
    <Choice name="origin" label="Origine declarată" options={fitmentOrigins} initial={row?.declaredOrigin??"unconfirmed"}/>
    <Choice name="usage" label="Utilizare" options={{accessory:"Accesoriu sau piesă",consumable:"Consumabil"}} initial={row?.usage??"accessory"}/>
    <fieldset className="vehicle-fitment-scope"><legend>Aplicabilitate</legend>
      {Object.entries(scopes).map(([key,label])=><label className="check-field" key={key}>
        <input type="radio" name="applicability" value={key} checked={scope===key} onChange={()=>setScope(key as keyof typeof scopes)}/>{label}
      </label>)}
      {scope==="model"&&<small>Sunt incluse configurațiile existente la salvare.</small>}
      {scope==="configurations"&&<div className="vehicle-fitment-checks" role="group" aria-label="Configurații incluse">
        {configurations.map(config=><label className="check-field" key={config.id}>
          <input type="checkbox" name="configurationId" value={config.id} checked={checked.includes(config.id)}
            onChange={event=>setChecked(list=>event.target.checked?[...list,config.id]:list.filter(id=>id!==config.id))}/>
          {config.name} · {config.year}</label>)}
      </div>}
      {scope==="years"&&<div className="vehicle-fitment-years">
        <label>De la<select name="fromYear" value={from} onChange={event=>setFrom(Number(event.target.value))}>
          {years.map(year=><option key={year}>{year}</option>)}</select></label>
        <label>Până la<select name="toYear" value={to} onChange={event=>setTo(Number(event.target.value))}>
          {years.map(year=><option key={year}>{year}</option>)}</select></label>
      </div>}
      {applicable.length>0&&<details><summary>Exclude configurații</summary>
        <div className="vehicle-fitment-checks">{applicable.map(config=><label className="check-field" key={config.id}>
          <input type="checkbox" name="excludedConfigurationId" value={config.id} checked={excluded.includes(config.id)}
            onChange={event=>setExcluded(list=>event.target.checked?[...list,config.id]:list.filter(id=>id!==config.id))}/>
          {config.name} · {config.year}</label>)}</div>
      </details>}
    </fieldset>
    <Choice name="verdict" label="Verdict" initial={row?.verdict??"unknown"} options={fitmentVerdicts}/>
    <TextField name="conditions" label="Condiții de montaj" value={row?.conditions??undefined} max={1000} optional/>
    <TextField name="exclusions" label="Excluderi și limitări" value={row?.exclusions??undefined} max={1000} optional/>
    <fieldset className="vehicle-fitment-scope"><legend>Kituri sau componente necesare</legend>
      {components.length>0&&<ul className="vehicle-fitment-components">
        {components.map(item=><li key={item.id}><input type="hidden" name="requiredComponentId" value={item.id}/>{item.label}
          <IconAction label={"Elimină "+item.label} onClick={()=>setComponents(list=>list.filter(value=>value.id!==item.id))}><X size={15}/></IconAction></li>)}
      </ul>}
      {components.length<12&&<CataloguePicker key={picker} kind="sku" name="pickComponent" label="Adaugă un SKU necesar" required={false}
        onSelection={item=>{if(item){setComponents(list=>list.some(value=>value.id===item.id)?list:[...list,item]);setPicker(value=>value+1);}}}/>}
    </fieldset>
    <Choice name="evidenceType" label="Sursă de verificare" initial={row?.evidenceType??"manufacturer_catalogue"} options={fitmentSources}/>
    <Field name="evidence" label="Dovadă sau referință" value={row?.evidence} max={400}/>
    <CataloguePicker kind="showroomDocument" name="documentId" label="Versiune document (opțional)" required={false}
      selected={row?.documentId?{id:row.documentId,label:row.documentTitle??"Versiunea asociată"}:undefined}/>
    <label>Pagina documentului (opțional)<input type="number" name="documentPage" min="1" max="10000" defaultValue={row?.documentPage??""}/></label>
    <TextField name="notes" label="Note interne" value={row?.notes??undefined} max={1000} optional/>
  </>;
}
