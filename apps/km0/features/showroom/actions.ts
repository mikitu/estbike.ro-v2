"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "../../../../packages/api-client";
import type { paths } from "../../../../packages/contracts/api";
import { requireSession } from "../../lib/session";
import type { MutationResult } from "../../lib/mutation";
import { reference } from "../../lib/presentation";
import { availabilityLabels,commercialLabels,configurationListQuery,dealerCapabilities,keys,link,manufacturerListQuery,modelListQuery,routes,leadModeLabels,statusLabels,universeLabels,type Register,type Owner } from "./model";

export type Command = "convert"|"create"|"identity"|"lifecycle"|"seo"|"relationship"|"location"|"specs"|"equipment"|"support"|"generation"|"year"|"asset";
class Invalid extends Error {}
export async function mutate(kind:Register,verb:Command,target:string|undefined,tab:string,configurationId:string|undefined,_:MutationResult,form:FormData):Promise<MutationResult> {
  const {api}=await requireSession();
  const field=(key:string)=>String(form.get(key)??"").trim();
  const text=(key:string)=>field(key)||null;
  const required=(key:string)=>{
    const value=field(key);
    if (!value) throw new Invalid("Completează câmpurile obligatorii.");
    return value;
  };
  const uuid=(key:string)=>{
    const value=reference(field(key));
    if (!value) throw new Invalid("Alege o înregistrare din rezultate.");
    return value;
  };
  const choice=<T extends string>(key:string,options:readonly T[],optional?:boolean)=>{
    const value=options.find(item=>item===field(key));
    if (!value&&!optional) throw new Invalid("Alege o opțiune validă.");
    return value;
  };
  const integer=(key:string)=>Number(required(key));
  const bool=(key:string)=>field(key)==="yes"?true:field(key)==="no"?false:null;
  const all=<T extends string>(key:string,options:readonly T[])=>options.filter(option=>form.getAll(key).includes(option));
  function specs() {
    return JSON.parse(field("legacySpecifications")||"{}") as Record<string,string|number|boolean>;
  }
  function typedSpecs() {
    const values:Record<string,string|number|null>=Object.create(null);
    for(const [key,value] of form) {
      const match=/^spec\.(number|text)\.([a-zA-Z0-9]+)$/.exec(key);
      if(!match||typeof value!=="string")continue;
      if(!value.trim()&&form.has("preserve."+match[2]))continue;
      values[match[2]]=value.trim() ? (match[1]==="number"?Number(value):value.trim()) : null;
    }
    return Object.keys(values).length?values:undefined;
  }
  function price() {
    const value=field("price").replace(",",".");
    if (!value) return null;
    if (!/^\d{1,13}(\.\d{1,2})?$/.test(value)) throw new Invalid("Prețul acceptă cel mult două zecimale.");
    const [whole,decimals=""]=value.split(".");
    return String(BigInt(whole)*100n+BigInt(decimals.padEnd(2,"0")));
  }
  function listing() {
    const available=choice("availability",keys(availabilityLabels),true);
    return {reference:text("commercialReference"),saleMode:choice("saleMode",keys(leadModeLabels))!,
      amountMinor:price(),currency:choice("currency",["EUR","RON"],true)??null,
      priceVisibility:choice("priceVisibility",["fixed","on_request"],true)??null,
      locationId:reference(field("locationId"))??null,availability:available==="unknown"?null:available??null,
      availabilityEvidence:field("availabilityEvidence"),validUntil:text("validUntil"),conditions:field("conditions"),
      vehicleCondition:choice("vehicleCondition",["new","demonstration","used"],true)??null,
      publicTitle:field("publicTitle"),publicDescription:field("publicDescription")};
  }
  const configuration=()=>({code:required("code"),label:required("label"),modelYear:integer("modelYear"),colour:verb==="create"?text("colour")??undefined:text("colour"),specifications:specs(),typedValues:typedSpecs()});
  const model=()=>({manufacturerId:uuid("manufacturerId"),model:required("model"),universe:choice("universe",keys(universeLabels))!});
  const manufacturer=()=>({name:required("name"),universes:all("universes",keys(universeLabels))});
  const params={id:target??""},expectedRevision=Number(form.get("revision"));
  let saved=target;
  try {
    if (verb==="convert") {
      if (kind==="listings"||!target||field("confirm")!=="yes") throw new Invalid("Confirmă conversia fișei.");
      await api.patch(`/v1/staff/showroom-manager/${kind}/{id}/convert-demo` as const,{params,body:{expectedRevision,confirm:true}});
    } else if (verb==="create") {
      switch(kind) {
        case "manufacturers": saved=(await api.post("/v1/staff/showroom-manager/manufacturers",{body:{
          ...manufacturer(),slug:text("slug")??undefined,website:text("website")??undefined,country:text("country")??undefined,
          description:text("description")??undefined,extendedDescription:text("extendedDescription")??undefined}})).id;break;
        case "models": saved=(await api.post("/v1/staff/showroom-manager/models",{body:{
          ...model(),slug:text("slug")??undefined,discipline:text("discipline")??undefined,description:text("description")??undefined}})).id;break;
        case "configurations": saved=(await api.post("/v1/staff/showroom-manager/configurations",{body:{modelId:uuid("modelId"),...configuration()}})).id;break;
        case "listings": saved=(await api.post("/v1/staff/showroom-manager/listings",{body:{variantId:configurationId??uuid("variantId"),...listing()}})).id;break;
      }
    } else if (verb==="identity") {
      switch(kind) {
        case "manufacturers": await api.patch("/v1/staff/showroom-manager/manufacturers/{id}",{params,body:{
          ...manufacturer(),expectedRevision,slug:required("slug"),website:text("website"),displayName:text("displayName"),
          experience:form.has("experience")?JSON.parse(field("experience")):undefined,country:text("country"),description:field("description"),extendedDescription:field("extendedDescription")}});break;
        case "models": await api.patch("/v1/staff/showroom-manager/models/{id}",{params,body:{
          ...model(),expectedRevision,slug:required("slug"),discipline:text("discipline"),description:field("description"),
          extendedDescription:field("extendedDescription"),publicVideo:text("publicVideo")}});break;
        case "configurations": await api.patch("/v1/staff/showroom-manager/configurations/{id}",{params,body:{expectedRevision,...configuration()}});break;
        case "listings": await api.patch("/v1/staff/showroom-manager/listings/{id}",{params,body:{expectedRevision,...listing()}});break;
      }
    } else if (verb==="lifecycle") {
      if (kind==="listings") await api.patch("/v1/staff/showroom-manager/listings/{id}/lifecycle",{params,body:{
        expectedRevision,status:choice("status",keys(statusLabels))!}});
      else await api.patch(`/v1/staff/showroom-manager/${kind}/{id}/lifecycle` as const,{params,body:{expectedRevision,
        status:choice("status",["published","draft","archived"])!}});
    } else if (verb==="seo"&&(kind==="models"||kind==="manufacturers")) {
      await api.patch(`/v1/staff/showroom-manager/${kind}/{id}/seo` as const,{params,body:{expectedRevision,
        publicTitle:field("publicTitle"),seoTitle:field("seoTitle"),metaDescription:field("metaDescription"),
        publicDescription:field("publicDescription"),socialImageId:reference(field("socialImageId"))??null}});
    } else if (verb==="relationship") {
      await api.patch("/v1/staff/showroom-manager/manufacturers/{id}/relationship",{params,body:{
        expectedRevision,status:choice("commercialStatus",keys(commercialLabels))!,authorised:bool("authorised"),
        vehicles:bool("vehicleSales"),oem:bool("oem"),service:bool("service"),contact:field("contact"),notes:field("notes"),
        evidence:field("evidence"),startsOn:text("startsOn"),endsOn:text("endsOn")}});
    } else if (verb==="location") {
      await api.patch("/v1/staff/showroom-manager/manufacturers/{id}/locations",{params,body:{expectedRevision,
        locationId:uuid("locationId"),capabilities:all("capabilities",keys(dealerCapabilities))}});
    } else if (verb==="specs") {
      const labels=form.getAll("customSpecificationLabel");
      const values=form.getAll("customSpecificationValue");
      if(labels.length!==values.length) throw new Invalid("Completează denumirea și valoarea fiecărei specificații.");
      const customSpecifications=form.has("editCustomSpecifications")?labels.map((label,index)=>({
        label:String(label).trim(),value:String(values[index]).trim(),
      })):undefined;
      await api.patch("/v1/staff/showroom-manager/models/{id}/specifications",{
        params,body:{expectedRevision,values:specs(),typedValues:typedSpecs(),customSpecifications},
      });
    } else if (verb==="equipment"||verb==="support") {
      const equipment=verb==="equipment"?form.getAll("equipmentName").map((name,index)=>({
        name:String(name).trim(),description:String(form.getAll("equipmentDescription")[index]??"").trim(),
        source:String(form.getAll("equipmentSource")[index]??"").trim(),
      })).filter(item=>item.name||item.source||item.description):undefined;
      const support=verb==="support"?{service:field("service"),warranty:field("warranty"),source:text("supportSource")}:undefined;
      await api.patch("/v1/staff/showroom-manager/models/{id}/editorial",{params,body:{expectedRevision,equipment,support}});
    } else if (verb==="generation") {
      await api.post("/v1/staff/showroom-manager/models/{id}/generations",{params,body:{expectedRevision,
        id:reference(field("generationId")),name:required("generation"),
        productionStart:field("productionStart")?integer("productionStart"):null,productionEnd:field("productionEnd")?integer("productionEnd"):null}});
    } else if (verb==="year") {
      await api.post("/v1/staff/showroom-manager/models/{id}/years",{params,body:{expectedRevision,year:integer("modelYear"),generationId:reference(field("generationId"))??null}});
    } else if (verb==="asset"&&kind!=="listings") {
      await api.patch(`/v1/staff/showroom-manager/${kind}/{id}/assets/{assetId}` as const,{
        params:{...params,assetId:uuid("assetId")},body:{expectedRevision,action:choice("action",["primary","archive"])!}});
    }
  } catch(error) {
    return {message:problem(error)};
  }
  revalidatePath("/operatiuni/[[...slug]]","page");
  const list=kind==="manufacturers"?link("",manufacturerListQuery({},field("list"))).slice(1):
    kind==="models"?link("",modelListQuery(field("list"))).slice(1):undefined;
  const fromModel=(kind==="configurations"||configurationId)&&field("fromModel")?link("",configurationListQuery(field("fromModel"))).slice(1):undefined;
  if (configurationId) redirect(link(routes.configurations+"/"+configurationId,{tab:"listare",salvat:"1",fromModel}));
  redirect(link(routes[kind]+(saved?"/"+saved:""),{tab:verb==="create"?undefined:tab,salvat:verb==="convert"?"real":"1",list,fromModel}));
}

export async function configurationModelFields(id:string) {
  const target=reference(id);
  if(!target)throw new Invalid("Alege un model din rezultate.");
  const {api}=await requireSession();
  const {years,specifications,specificationDefinitions,generationRows,yearRows}=await api.get("/v1/staff/showroom-manager/models/{id}",{params:{id:target}});
  return {years,specifications,specificationDefinitions,generationRows,yearRows};
}
function problem(error:unknown) {
  if (error instanceof Invalid) return error.message;
  if (error instanceof ApiError) {
    if (error.status===403) return "Contul tău nu are permisiunea necesară.";
    if (error.message==="Convert the demo parent first") return "Transformă mai întâi producătorul și apoi modelul în date reale.";
    if (error.message==="Mixed showroom data") return "Verifică fișele asociate. Conversia ar modifica și alte înregistrări.";
    if (error.status===409) return "Verifică datele, dependențele și revizia curentă înainte de a retrimite.";
    if (error.status===400) {
      if(error.message.startsWith("Există deja o specificație cu denumirea")||
        error.message==="Denumirea specificației trebuie să conțină litere sau cifre.") return error.message;
      return "Verifică valorile, formatele și câmpurile obligatorii.";
    }
    if (error.status===503) return "Stocarea fișierelor nu este disponibilă.";
  }
  return "Operațiunea nu a putut fi confirmată.";
}

type StartUpload=paths["/v1/staff/showroom-manager/models/{id}/assets"]["post"]["requestBody"]["content"]["application/json"];
export async function startShowroomUpload(kind:Owner,id:string,input:StartUpload) {
  const {api}=await requireSession();
  try {
    const result=await api.post(`/v1/staff/showroom-manager/${kind}/{id}/assets` as const,{params:{id},body:input});
    return {result};
  } catch(error) {return {error:uploadProblem(error)};}
}
export async function finishShowroomUpload(kind:Owner,id:string,expectedRevision:number,uploadId:string) {
  const {api}=await requireSession();
  try {
    await api.post(`/v1/staff/showroom-manager/${kind}/{id}/assets/complete` as const,{params:{id},body:{expectedRevision,uploadId}});
    revalidatePath("/operatiuni/[[...slug]]","page");
    return {saved:true};
  } catch(error) {return {error:uploadProblem(error)};}
}

export async function removeManufacturerLogo(id:string,assetId:string,expectedRevision:number) {
  const {api}=await requireSession();
  try {
    await api.patch("/v1/staff/showroom-manager/manufacturers/{id}/assets/{assetId}",{
      params:{id,assetId},body:{expectedRevision,action:"archive"},
    });
    revalidatePath("/operatiuni/[[...slug]]","page");
    return {saved:true};
  } catch(error) {return {error:problem(error)};}
}

function uploadProblem(error:unknown) {
  if(error instanceof ApiError&&error.status===400) return "Fișierul nu a trecut validarea. Verifică formatul și încearcă o copie intactă.";
  if(error instanceof ApiError&&error.status===503) return "Stocarea fișierelor este indisponibilă.";
  return problem(error);
}
