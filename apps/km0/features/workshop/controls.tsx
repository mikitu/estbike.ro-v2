import Link from "next/link";
import type { ReactNode } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { DetailTabs } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field,SelectField,TextField } from "../../components/operations";
import { keys,link } from "../showroom/model";
import { workshopAction,type WorkshopAction } from "./actions";
import { categoryNames,sources,vehicleTypes,type Options } from "./model";

export function WorkshopForm({operation,id,parent,state={},title,confirmation,version,children}:{
  operation:WorkshopAction;id?:string;parent:"calendar"|"appointments"|"intake"|"team";state?:Record<string,string|undefined>;
  title:string;confirmation?:string;version?:number;children?:ReactNode;
}) {
  return <MutationForm title={title} confirmation={confirmation} action={workshopAction.bind(null,operation,id,parent,state)}>
    {version&&<input type="hidden" name="version" value={version}/>}
    {children}
  </MutationForm>;
}
export function WorkshopTabs({base,tabs,selected,state={}}:{base:string;tabs:readonly (readonly [string,string])[];
  selected:string;state?:Record<string,string|undefined>;
}) {
  return <DetailTabs className="taxonomy-tabs showroom-tabs" label="Spații de lucru service" items={tabs} selected={selected}
    href={key=>link(base,{...state,tab:key})}/>;
}
export function WorkshopStatus({state,label}:{state:string;label:string}) {
  return <span className="status" data-status={["completed","closed","confirmed","ready","arrived","accepted","delivered","handover"].includes(state)?"completed":
    ["cancelled","rejected","no_show","withdrawn"].includes(state)?"cancelled":["in_progress","issued","awaiting_approval","awaiting_parts","quality"].includes(state)?"in_progress":"draft"}>{label}</span>;
}
export function Locations({options,value}:{options:Options["locations"];value?:string|null}) {
  return <SelectField name="locationId" label="Locație atelier" options={options.map(item=>item.id)} value={value??undefined}
    labels={Object.fromEntries(options.map(item=>[item.id,item.name]))}/>;
}
export function OptionalPeople({options,resource,technician}:{options:Options;resource?:string|null;technician?:string|null}) {
  return <>
    <label>Tehnician<select name="technicianId" defaultValue={technician??""}><option value="">Nealocat</option>
      {options.technicians.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
    <label>Resursă atelier<select name="resourceId" defaultValue={resource??""}><option value="">Nealocată</option>
      {options.resources.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
  </>;
}
export function TimeFields({begin,end}:{begin?:string;end?:string}) {
  return <><Field name="begin" label="Ora de început" type="time" value={begin}/><Field name="end" label="Ora de sfârșit" type="time" value={end}/></>;
}
export function IntakeFields({options,day,location,manual=false}:{options:Options;day:string;location?:string;manual?:boolean}) {
  return <>
    <CataloguePicker kind="customer" name="customerId" label="Client CRM"/>
    <p className="taxonomy-soft">Pentru un client nou, folosește <Link href="/operatiuni/clienti">registrul Clienți / CRM</Link>.</p>
    <SelectField name="vehicleType" label="Tip vehicul" options={vehicleTypes}/>
    <Field name="manufacturer" label="Producător" max={120}/>
    <Field name="model" label="Model" max={120}/>
    <Field name="vehicleYear" label="An model" max={20} optional/>
    <Field name="vehicleVersion" label="Configurație client" max={120} optional/>
    <SelectField name="category" label="Serviciu solicitat" options={keys(categoryNames)} labels={categoryNames}/>
    <TextField name="description" label="Sesizare / lucrări solicitate" max={4000}/>
    <Locations options={options.locations} value={location}/>
    <Field name="day" label="Dată preferată" type="date" value={day}/>
    {manual&&<SelectField name="source" label="Canalul solicitării" options={["phone","email","in_person","other"]} labels={sources}/>}
  </>;
}
export function WorkshopPanel({title,children}:{title:string;children:ReactNode}) {
  return <section className="table-card showroom-panel"><h2>{title}</h2>{children}</section>;
}
