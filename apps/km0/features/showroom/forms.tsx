import type { ReactNode } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";
import type { CatalogueOption } from "../../components/catalogue-combobox";
import { MutationForm } from "../../components/mutation-form";
import { Field, SelectField, TextField } from "../../components/operations";
import { mutate,type Command } from "./actions";
import { ConfigurationYearAndSpecs } from "./vehicle-fields";
import { availabilityLabels,commercialLabels,dealerCapabilities,keys,leadModeLabels,universeLabels,type Configuration,type Listing,type Manufacturer,
  type Model,type Register } from "./model";

export type Location = { id:string;name:string };
export function FormGroup({title,children}:{title:string;children:ReactNode}) {
  return <fieldset className="showroom-form-group km0-form-grid"><legend>{title}</legend>{children}</fieldset>;
}
export function Form({kind,verb,id,tab,revision,title,heading,cancelHref,className,formId,confirmation,configurationId,children}:{
  kind:Register;verb:Command;id?:string;tab:string;revision?:number;title:string;heading?:string|false;cancelHref?:string;
  className?:string;formId?:string;confirmation?:string;configurationId?:string;children?:ReactNode;
}) {
  return <MutationForm title={title} heading={heading} cancelHref={cancelHref} className={className} formId={formId}
    action={mutate.bind(null,kind,verb,id,tab,configurationId)} confirmation={confirmation}>
    {revision&&<input type="hidden" name="revision" value={revision}/>}
    {children}
  </MutationForm>;
}
export function ManufacturerFields({record,compact=false}:{record?:Manufacturer;compact?:boolean}) {
  return <>
    <FormGroup title="Identitate">
      <Field name="name" label={compact?"Nume producător":"Denumire oficială"} max={120} value={record?.officialName}/>
      {record&&!compact&&<Field name="displayName" label="Nume afișat" max={120} value={record.profile.displayName??undefined} optional/>}
      <Slug value={record?.slug} locked={record?.slugLocked||record?.isDemo}/>
      <Field name="country" label={compact?"Țară / regiune":"Țara de origine"} value={record?.country??undefined} max={120} optional/>
      <Field name="website" label="Website oficial (HTTPS)" type="url" max={1500} value={record?.website??undefined} optional/>
    </FormGroup>
    {record?.isDemo?<>
      {record.configuredUniverses.map(universe=><input key={universe} type="hidden" name="universes" value={universe}/>)}
      <p><strong>Universuri asociate</strong> · {record.universes.map(universe=>universeLabels[universe]).join(" · ")||"Nespecificate"}</p>
    </>:<fieldset className="showroom-checks"><legend>Universuri asociate</legend>
      {keys(universeLabels).map(value=><label key={value}><input type="checkbox" name="universes" value={value}
        defaultChecked={record?.configuredUniverses.includes(value)}/>{universeLabels[value]}</label>)}
    </fieldset>}
    {compact?<><TextField name="description" label="Descriere" value={record?.profile.description??undefined} max={4000} optional/>
      <details className="manufacturer-extra-fields">
        <summary>Nume afișat și descriere extinsă</summary>
        <Field name="displayName" label="Nume afișat" max={120} value={record?.profile.displayName??undefined} optional/>
        <TextField name="extendedDescription" label="Descriere extinsă" value={record?.profile.extendedDescription??undefined} max={4000} optional/>
      </details></>:<FormGroup title="Prezentare">
        <TextField name="description" label="Descriere scurtă" value={record?.profile.description??undefined} max={4000} optional/>
        <TextField name="extendedDescription" label="Descriere extinsă" value={record?.profile.extendedDescription??undefined} max={4000} optional/>
      </FormGroup>}
  </>;
}
function Slug({value,locked}:{value?:string;locked?:boolean}) {
  return <label>Identificator URL<input name="slug" maxLength={100} defaultValue={value} readOnly={locked} required={Boolean(value)}
    pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder={value?undefined:"Se generează din denumire"}/></label>;
}
export function ModelFields({record,manufacturer,compact=false}:{record?:Model;manufacturer?:CatalogueOption;compact?:boolean}) {
  const selected=record?{id:record.manufacturerId,label:record.manufacturer}:manufacturer;
  const locked=record?.isDemo||record?.slugLocked||Boolean(record?.variants);
  const presentation=<>
    <TextField name="description" label="Descriere scurtă" value={record?.profile.description??undefined} max={4000} optional/>
    {record&&<>
      <TextField name="extendedDescription" label="Descriere extinsă" value={record.profile.extendedDescription??undefined} max={4000} optional/>
      <Field name="publicVideo" label="Adresă video HTTPS" type="url" value={record.profile.publicVideo??undefined} optional/>
    </>}
  </>;
  return <>
    <FormGroup title="Identitate și încadrare">
    {locked?<><input type="hidden" name="manufacturerId" value={record!.manufacturerId}/><p>{record!.manufacturer} · {universeLabels[record!.universe]}</p></>:
      <CataloguePicker combobox showroom={{usage:"associate"}} kind="manufacturer" name="manufacturerId" label="Producător" selected={selected}/>}
    <Field name="model" label="Nume model" max={120} value={record?.name}/>
    <Slug value={record?.slug} locked={record?.isDemo||record?.slugLocked}/>
    {locked?<input type="hidden" name="universe" value={record?.universe}/>:
      <SelectField name="universe" label="Univers" options={keys(universeLabels)} labels={universeLabels} value={record?.universe}/>}
    <Field name="discipline" label={compact?"Segment":"Disciplină"} value={record?.discipline??undefined} max={120} optional/>
    </FormGroup>
    {compact?<details className="showroom-model-description"><summary>Descriere și video</summary>{presentation}</details>:
      <FormGroup title="Prezentare">{presentation}</FormGroup>}
  </>;
}
export function ConfigurationFields({record,model}:{record?:Configuration;model?:Model}) {
  return <>
    <FormGroup title="Identitatea configurației">
      {!record&&model&&<><input type="hidden" name="modelId" value={model.id}/><p>{model.manufacturer} · {model.name}</p></>}
      <Field name="label" label="Denumire configurație" max={120} value={record?.label}/>
      <Field name="code" label="Referință configurație" max={100} value={record?.code}/>
      <Field name="colour" label="Culoare" max={120} value={record?.colour??undefined} optional/>
    </FormGroup>
    <ConfigurationYearAndSpecs modelId={record?.modelId??model?.id}
      model={record?{years:record.years,specificationDefinitions:record.specificationDefinitions,specifications:record.inheritedSpecifications}:model}
      currentYear={record?.modelYear} initial={record?.specifications}/>
  </>;
}
function OptionalSelect({name,label,value,labels}:{name:string;label:string;value?:string|null;labels:Record<string,string>}) {
  return <label>{label}<select name={name} defaultValue={value??""}>
    <option value="">Nespecificat</option>{Object.entries(labels).map(([code,title])=><option key={code} value={code}>{title}</option>)}
  </select></label>;
}
export function ListingFields({record,locations,variant,configuration}:{record?:Listing;locations:Location[];variant?:CatalogueOption;configuration?:Configuration}) {
  return <>
    <FormGroup title="Vehicul și mod comercial">
    {record||configuration?<p>{(record??configuration)?.manufacturer} · {(record??configuration)?.model} · {(record??configuration)?.label} · {(record??configuration)?.modelYear}</p>:
      <CataloguePicker combobox showroom={{usage:"listing"}} kind="vehicle" name="variantId" label="Configurație vehicul" selected={variant}/>}
    {record?.saleMode==="direct_purchase"&&<p className="notice">Alege un mod de solicitare pentru a înlocui modul comercial istoric.</p>}
    <SelectField name="saleMode" label="Mod comercial" options={keys(leadModeLabels)} labels={leadModeLabels}
      value={record?.saleMode==="direct_purchase"?undefined:record?.saleMode??"quote_required"}/>
    <Field name="commercialReference" label="Referință listare" max={120} value={record?.reference??undefined} optional/>
    <Field name="publicTitle" label="Titlu public" max={120} value={record?.publicTitle} optional/>
    <TextField name="publicDescription" label="Descriere publică" max={4000} value={record?.publicDescription} optional/>
    </FormGroup><FormGroup title="Preț și afișare">
    <OptionalSelect name="priceVisibility" label="Afișarea prețului" value={record?.priceVisibility} labels={{fixed:"Preț fix",on_request:"La cerere"}}/>
    <Field name="price" label="Preț de vânzare" value={record?.amountMinor?String(Number(record.amountMinor)/100):undefined} optional/>
    <OptionalSelect name="currency" label="Monedă" value={record?.currency} labels={{EUR:"EUR",RON:"RON"}}/>
    </FormGroup><FormGroup title="Disponibilitate și dovadă">
    <OptionalSelect name="availability" label="Disponibilitate" value={record?.availability} labels={availabilityLabels}/>
    <Field name="availabilityEvidence" label="Dovada disponibilității" max={250} value={record?.availabilityEvidence} optional/>
    </FormGroup><FormGroup title="Locație și stare vehicul">
    {locations.length?<OptionalSelect name="locationId" label="Locație comercială" value={record?.locationId} labels={Object.fromEntries(locations.map(item=>[item.id,item.name]))}/>:
      record?.locationId&&<input type="hidden" name="locationId" value={record.locationId}/>}
    <OptionalSelect name="vehicleCondition" label="Starea vehiculului" value={record?.vehicleCondition}
      labels={{new:"Nou",demonstration:"Vehicul demonstrativ",used:"Utilizat"}}/>
    </FormGroup><FormGroup title="Valabilitate și condiții">
    <Field name="validUntil" label="Valabilă până la" type="date" value={record?.validUntil??undefined} optional/>
    <TextField name="conditions" label="Condiții comerciale" value={record?.conditions} max={4000} optional/>
    </FormGroup>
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
