import type { ReactNode } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { MutationForm } from "../../components/mutation-form";
import { Field, SelectField, TextField } from "../../components/operations";
import { mutate,type Command } from "./actions";
import { SpecificationFields } from "./controls";
import { availabilityLabels,commercialLabels,dealerCapabilities,keys,saleLabels,universeLabels,type Configuration,type Listing,type Manufacturer,
  type Model,type Register } from "./model";

export type Location = { id:string;name:string };
export function Form({kind,verb,id,tab,revision,title,confirmation,children}:{
  kind:Register;verb:Command;id?:string;tab:string;revision?:number;title:string;confirmation?:string;children?:ReactNode;
}) {
  return <MutationForm title={title} action={mutate.bind(null,kind,verb,id,tab)} confirmation={confirmation}>
    {revision&&<input type="hidden" name="revision" value={revision}/>}
    {children}
  </MutationForm>;
}
export function ManufacturerFields({record}:{record?:Manufacturer}) {
  return <>
    <Field name="name" label="Denumire oficială" max={120} value={record?.officialName}/>
    {record&&<Field name="displayName" label="Nume afișat" max={120} value={record.profile.displayName??undefined} optional/>}
    <Slug value={record?.slug} locked={record?.slugLocked}/>
    <Field name="website" label="Website oficial (HTTPS)" type="url" max={1500} value={record?.website??undefined} optional/>
    <fieldset className="showroom-checks"><legend>Universuri asociate</legend>
      {keys(universeLabels).map(value=><label key={value}><input type="checkbox" name="universes" value={value}
        defaultChecked={record?.configuredUniverses.includes(value)}/>{universeLabels[value]}</label>)}
    </fieldset>
    {record&&<>
      <Field name="country" label="Țara de origine" value={record.profile.country??undefined} optional/>
      <TextField name="description" label="Descriere scurtă" value={record.profile.description??undefined} max={4000} optional/>
      <TextField name="extendedDescription" label="Descriere extinsă" value={record.profile.extendedDescription??undefined} max={4000} optional/>
    </>}
  </>;
}
function Slug({value,locked}:{value?:string;locked?:boolean}) {
  return <label>Identificator URL<input name="slug" maxLength={100} defaultValue={value} readOnly={locked} required={Boolean(value)}
    pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder={value?undefined:"Se generează din denumire"}/></label>;
}
export function ModelFields({record,manufacturer}:{record?:Model;manufacturer?:{id:string;label:string}}) {
  const selected=record?{id:record.manufacturerId,label:record.manufacturer}:manufacturer;
  const locked=record?.slugLocked||Boolean(record?.variants);
  return <>
    {locked?<><input type="hidden" name="manufacturerId" value={record!.manufacturerId}/><p>{record!.manufacturer} · {universeLabels[record!.universe]}</p></>:
      <CataloguePicker kind="manufacturer" name="manufacturerId" label="Producător" selected={selected}/>}
    <Field name="model" label="Nume model" max={120} value={record?.name}/>
    <Slug value={record?.slug} locked={record?.slugLocked}/>
    {locked?<input type="hidden" name="universe" value={record?.universe}/>:
      <SelectField name="universe" label="Univers" options={keys(universeLabels)} labels={universeLabels} value={record?.universe}/>}
    <Field name="discipline" label="Disciplină" value={record?.discipline??undefined} max={120} optional/>
    <TextField name="description" label="Descriere scurtă" value={record?.profile.description??undefined} max={4000} optional/>
    {record&&<>
      <TextField name="extendedDescription" label="Descriere extinsă" value={record.profile.extendedDescription??undefined} max={4000} optional/>
      <Field name="publicVideo" label="Adresă video HTTPS" type="url" value={record.profile.publicVideo??undefined} optional/>
    </>}
  </>;
}
export function ConfigurationFields({record,model}:{record?:Configuration;model?:Model}) {
  return <>
    {!record&&(model?<><input type="hidden" name="modelId" value={model.id}/><p>{model.manufacturer} · {model.name}</p></>:
      <CataloguePicker kind="vehicleModel" name="modelId" label="Model vehicul"/>)}
    <Field name="label" label="Denumire configurație" max={120} value={record?.label}/>
    <Field name="code" label="Referință configurație" max={100} value={record?.code}/>
    {model?.years.length?<SelectField name="modelYear" label="An model" value={record?String(record.modelYear):undefined} options={model.years.map(String)}/>:
      <Field name="modelYear" label="An model" type="number" value={record?String(record.modelYear):undefined}/>}
    <SpecificationFields initial={record?.specifications}/>
  </>;
}
function OptionalSelect({name,label,value,labels}:{name:string;label:string;value?:string|null;labels:Record<string,string>}) {
  return <label>{label}<select name={name} defaultValue={value??""}>
    <option value="">Nespecificat</option>{Object.entries(labels).map(([code,title])=><option key={code} value={code}>{title}</option>)}
  </select></label>;
}
export function ListingFields({record,locations,variant}:{record?:Listing;locations:Location[];variant?:{id:string;label:string}}) {
  return <>
    {!record&&<CataloguePicker kind="vehicle" name="variantId" label="Configurație vehicul" selected={variant}/>}
    <SelectField name="saleMode" label="Mod comercial" options={keys(saleLabels)} labels={saleLabels} value={record?.saleMode}/>
    <Field name="commercialReference" label="Referință listare" max={120} value={record?.reference??undefined} optional/>
    <Field name="publicTitle" label="Titlu public" max={120} value={record?.publicTitle} optional/>
    <TextField name="publicDescription" label="Descriere publică" max={4000} value={record?.publicDescription} optional/>
    <OptionalSelect name="priceVisibility" label="Afișarea prețului" value={record?.priceVisibility} labels={{fixed:"Preț fix",on_request:"La cerere"}}/>
    <Field name="price" label="Preț de vânzare" value={record?.amountMinor?String(Number(record.amountMinor)/100):undefined} optional/>
    <OptionalSelect name="currency" label="Monedă" value={record?.currency} labels={{EUR:"EUR",RON:"RON"}}/>
    <OptionalSelect name="availability" label="Disponibilitate" value={record?.availability} labels={availabilityLabels}/>
    <Field name="availabilityEvidence" label="Dovada disponibilității" max={250} value={record?.availabilityEvidence} optional/>
    <OptionalSelect name="locationId" label="Locație comercială" value={record?.locationId} labels={Object.fromEntries(locations.map(item=>[item.id,item.name]))}/>
    <OptionalSelect name="vehicleCondition" label="Starea vehiculului" value={record?.vehicleCondition}
      labels={{new:"Nou",demonstration:"Vehicul demonstrativ",used:"Utilizat"}}/>
    <Field name="validUntil" label="Valabilă până la" type="date" value={record?.validUntil??undefined} optional/>
    <TextField name="conditions" label="Condiții comerciale" value={record?.conditions} max={4000} optional/>
  </>;
}
export function RelationshipFields({record}:{record:Manufacturer}) {
  const data=record.relationship;
  const status=(value?:boolean|null)=>value===true?"yes":value===false?"no":undefined;
  const labels={yes:"Da",no:"Nu"};
  return <>
    <SelectField name="commercialStatus" label="Stare" options={keys(commercialLabels)} labels={commercialLabels} value={record.relationshipStatus}/>
    <OptionalSelect name="authorised" label="Dealer autorizat" labels={labels} value={status(data?.authorised)}/>
    <OptionalSelect name="vehicleSales" label="Vânzări vehicule" labels={labels} value={status(data?.vehicles)}/>
    <OptionalSelect name="oem" label="Piese și accesorii OEM" labels={labels} value={status(data?.oem)}/>
    <OptionalSelect name="service" label="Service" labels={labels} value={status(data?.service)}/>
    <Field name="contact" label="Contact comercial" value={data?.contact} max={250} optional/>
    <Field name="evidence" label="Dovadă / referință comercială" value={data?.evidence} max={250} optional/>
    <Field name="startsOn" label="Data de început" type="date" value={data?.startsOn??undefined} optional/>
    <Field name="endsOn" label="Data de final" type="date" value={data?.endsOn??undefined} optional/>
    <TextField name="notes" label="Note interne" value={data?.notes} max={4000} optional/>
  </>;
}
export function DealerLocationFields({locations,record}:{locations:Location[];record?:Manufacturer["locations"][number]}) {
  return <>
    <SelectField name="locationId" label="Locație EST BIKE" options={locations.map(item=>item.id)}
      labels={Object.fromEntries(locations.map(item=>[item.id,item.name]))} value={record?.id}/>
    <fieldset className="showroom-checks"><legend>Capabilități</legend>
      {keys(dealerCapabilities).map(value=><label key={value}><input type="checkbox" name="capabilities" value={value}
        defaultChecked={record?.capabilities.includes(value)}/>{dealerCapabilities[value]}</label>)}
    </fieldset>
  </>;
}
