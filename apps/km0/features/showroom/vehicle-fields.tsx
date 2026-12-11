"use client";

import Link from "next/link";
import { useEffect,useId,useRef,useState } from "react";
import { Plus,X } from "lucide-react";
import type { components } from "../../../../packages/contracts/api";
import { IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { configurationModelFields } from "./actions";
import { specificationDisplay,type SpecificationDefinition } from "./model";

type Values=Record<string,string|number|boolean>;
const textSuggestions:Record<string,readonly string[]>={
  tipMotor:["Monocilindru","Doi cilindri","Trei cilindri","Patru cilindri","Electric"],
  transmisie:["Manuală","Automată","Semiautomată","CVT","DCT"],
};

function SpecificationChoice({name,label,value,suggestions,describedBy}:{
  name:string;label:string;value:string;suggestions:readonly string[];describedBy?:string;
}) {
  const choices=[...new Set(value?[...suggestions,value]:suggestions)];
  const [selected,setSelected]=useState(value?"value:"+value:"");
  const custom=selected==="custom";
  return <div className="showroom-spec-choice">
    <label>{label}<select aria-describedby={describedBy} value={selected} onChange={event=>setSelected(event.target.value)}>
      <option value="">Nespecificat</option>
      {choices.map(choice=><option value={"value:"+choice} key={choice}>{choice}</option>)}
      <option value="custom">Altă valoare…</option>
    </select></label>
    {custom?<label>Valoare pentru {label.toLocaleLowerCase("ro")}<input type="text" name={name} maxLength={500} required/></label>:
      <input type="hidden" name={name} value={selected.slice("value:".length)}/>}
  </div>;
}

export function VehicleSpecifications({definitions,initial={},inherited={},modelEditor=false}:{
  definitions:readonly SpecificationDefinition[];initial?:Values;inherited?:Values;modelEditor?:boolean;
}) {
  const id=useId();
  const legacy=Object.fromEntries(Object.entries(initial).filter(([key,value])=>{
    const field=definitions.find(item=>item.key===key);
    return !field||typeof value!==(field.type==="number"?"number":"string");
  }));
  return <div className="showroom-spec-grid">
    <input type="hidden" name="legacySpecifications" value={JSON.stringify(legacy)}/>
    {definitions.map(field=>{
      const old=legacy[field.key];
      const inheritedValue=inherited[field.key];
      const label=field.label+(field.unit?" ("+field.unit+")":"");
      const name="spec."+field.type+"."+field.key;
      const value=old===undefined?String(initial[field.key]??""):"";
      const suggestions=modelEditor&&field.type==="text"?textSuggestions[field.key]:undefined;
      const hintId=id+"-"+field.key;
      const hasInheritedValue=initial[field.key]===undefined&&inheritedValue!==undefined;
      const describedBy=old!==undefined||hasInheritedValue?hintId:undefined;
      return <div key={field.key} className="showroom-spec-field">
        {suggestions?<SpecificationChoice name={name} label={label} value={value} suggestions={suggestions} describedBy={describedBy}/>:
          <label>{label}<input name={name} type={field.type==="number"?"number":"text"}
            min={field.type==="number"?0.000001:undefined} step={field.type==="number"?"any":undefined} maxLength={500}
            defaultValue={value} aria-describedby={describedBy}/></label>}
        {old!==undefined&&<><input type="hidden" name={"preserve."+field.key} value="1"/>
          <small id={hintId}>Valoare existentă · {String(old)}</small></>}
        {hasInheritedValue&&
          <small id={hintId}>Din model · {specificationDisplay(definitions,field.key,inheritedValue)[1]}</small>}
      </div>;
    })}
    {!modelEditor&&Object.entries(legacy).filter(([key])=>!definitions.some(item=>item.key===key)).map(([key,value])=>
      <div key={key}><strong>{key}</strong><p>{String(value)}</p></div>)}
  </div>;
}

type AdditionalSpecification=NonNullable<components["schemas"]["ShowroomModelDetail"]["customSpecifications"]>[number];

export function AdditionalSpecifications({initial}:{
  initial:readonly AdditionalSpecification[];
}) {
  const [rows,setRows]=useState(()=>initial.map((entry,id)=>({...entry,id})));
  const nextId=useRef(initial.length);
  const autofocus=useRef<number>(undefined);
  const heading=useId();
  function add() {
    const id=nextId.current++;
    autofocus.current=id;
    setRows(previous=>[...previous,{id,label:"",value:""}]);
  }
  return <section className="showroom-additional-specs" aria-labelledby={heading}>
    <input type="hidden" name="editCustomSpecifications" value="1"/>
    <header>
      <h3 id={heading}>Specificații suplimentare</h3>
      <button className="km0-action" type="button" onClick={add} disabled={rows.length>=50}>
        <Plus size={16} aria-hidden="true"/> Adaugă specificație
      </button>
    </header>
    {rows.map((entry,index)=><div className="showroom-additional-spec-row" key={entry.id}>
      <label>Denumire<input name="customSpecificationLabel" defaultValue={entry.label} maxLength={120}
        required ref={input=>{
          if(input&&autofocus.current===entry.id) {
            input.focus();
            autofocus.current=undefined;
          }
        }}/></label>
      <label>Valoare<input name="customSpecificationValue" defaultValue={entry.value} maxLength={500} required/></label>
      <IconAction label={entry.label?"Elimină specificația "+entry.label:"Elimină rândul "+(index+1)}
        onClick={()=>setRows(previous=>previous.filter(row=>row.id!==entry.id))}><X size={16}/></IconAction>
    </div>)}
    {rows.length>=50&&<p>Ai atins limita de 50 de specificații suplimentare.</p>}
  </section>;
}

type ModelFields=Pick<Awaited<ReturnType<typeof configurationModelFields>>,"years"|"specifications"|"specificationDefinitions">;
export function ConfigurationYearAndSpecs({model,modelId,currentYear,initial={}}:{
  model?:ModelFields;modelId?:string;currentYear?:number;initial?:Values;
}) {
  const [target,setTarget]=useState(modelId);
  const [fields,setFields]=useState(model);
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!target||model)return;
    let current=true;
    configurationModelFields(target).then(result=>{if(current)setFields(result);},()=>{if(current)setFailed(true);});
    return ()=>{current=false;};
  },[model,retry,target]);
  const years=fields?.years??[];
  return <>
    {!modelId&&<CataloguePicker combobox showroom={{usage:"configuration"}} kind="vehicleModel" name="modelId" label="Model vehicul"
      onSelection={option=>{setTarget(option?.id);setFields(undefined);setFailed(false);}}/>}
    {target&&!fields&&!failed&&<p role="status">Se încarcă anii și specificațiile modelului…</p>}
    {failed&&<p role="alert">Datele modelului nu au putut fi încărcate.
      <button type="button" className="km0-action" onClick={()=>{setFailed(false);setRetry(value=>value+1);}}>Reîncearcă</button></p>}
    <label>An model<select name="modelYear" key={target??"empty"} required defaultValue={currentYear??""} aria-describedby={!years.length?"showroom-config-year":undefined}>
      <option value="">Alege anul modelului</option>
      {years.map(year=><option key={year} value={year}>{year}</option>)}
    </select></label>
    {fields&&!years.length&&target&&<p id="showroom-config-year">Înregistrează mai întâi un an model.{" "}
      <Link href={"/operatiuni/vehicule/"+target+"?tab=generatii"}>Deschide generațiile și anii model</Link></p>}
    {fields&&<fieldset className="showroom-form-group"><legend>Specificații proprii configurației</legend>
      <VehicleSpecifications key={target} definitions={fields.specificationDefinitions} initial={initial} inherited={fields.specifications}/>
    </fieldset>}
  </>;
}

type Equipment=components["schemas"]["ShowroomModelDetail"]["equipment"];
export function EquipmentFields({items}:{items:Equipment}) {
  const [rows,setRows]=useState(()=>items.map((item,id)=>({...item,id})));
  const [next,setNext]=useState(rows.length);
  return <>
    {rows.map((item,index)=><fieldset key={item.id} className="showroom-form-group"><legend>Echipare {index+1}</legend>
      <label>Denumire<input name="equipmentName" required maxLength={120} defaultValue={item.name}/></label>
      <label>Descriere<textarea name="equipmentDescription" maxLength={1000} defaultValue={item.description}/></label>
      <label>Sursă<input name="equipmentSource" required maxLength={120} defaultValue={item.source}/></label>
      <button type="button" className="km0-action" onClick={()=>setRows(previous=>previous.filter(row=>row.id!==item.id))}>Elimină echiparea</button>
    </fieldset>)}
    {rows.length<30&&<button type="button" className="km0-action" onClick={()=>{
      setRows(previous=>[...previous,{id:next,name:"",description:"",source:""}]);setNext(next+1);
    }}>Adaugă echipare</button>}
  </>;
}
