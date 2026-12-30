"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "../../../../packages/api-client";
import type { paths } from "../../../../packages/contracts/api";
import type { MutationResult } from "../../lib/mutation";
import { reference } from "../../lib/presentation";
import { requireSession } from "../../lib/session";
import { documentLabels,keys,link } from "./model";

type Kind="oem"|"documents";
type Verb="create"|"edit"|"state"|"association"|"import"|"apply";
class InvalidImport extends Error {}
export async function libraryCommand(kind:Kind,verb:Verb,id:string|undefined,tab:string,_:MutationResult,form:FormData):Promise<MutationResult> {
  const {api}=await requireSession();
  const value=(name:string)=>String(form.get(name)??"").trim();
  const optional=(name:string)=>value(name)||null;
  const uuid=(name:string)=>reference(value(name));
  const choose=<T extends string>(name:string,options:readonly T[])=>{
    const input=options.find(key=>key===value(name));
    if (!input) throw new Error("selection");
    return input;
  };
  const params={id:id??""},expectedRevision=Number(form.get("revision"));
  const targets=["manufacturer","model","configuration","accessory"] as const;
  function association() {
    return {target:choose("target",targets),targetId:uuid("targetId")??"",generationId:uuid("generationId")??null,
      year:optional("year")?Number(value("year")):null,note:value("note")};
  }
  function document() {
    return {title:value("title"),type:choose("type",keys(documentLabels)),reference:optional("reference"),description:value("description"),
      language:value("language"),originalDate:optional("originalDate"),versionLabel:value("versionLabel"),provenance:value("provenance"),
      rightsReference:value("rightsReference"),visibility:choose("visibility",["internal","public"]),externalUrl:optional("url")};
  }
  function oem() {
    return {variantId:uuid("variantId")??"",productVariantId:uuid("productVariantId")??"",title:value("title"),
      reference:value("reference"),evidence:value("evidence"),sourceType:choose("sourceType",["catalogue","fiche","bulletin","installation","distributor","inspection","other"]),
      locator:value("locator"),documentId:uuid("documentId")??null,verdict:choose("verdict",["compatible","incompatible","unknown"]),
      conditions:value("conditions"),supersedesId:uuid("supersedesId")??null};
  }
  const base=kind==="documents"?"/operatiuni/documente":"/operatiuni/oem";
  let next=id;
  try {
    if (verb==="import") {
      const file=form.get("csvFile");
      if(!(file instanceof File)||!file.size||file.size>80000||!file.name.toLowerCase().endsWith(".csv"))
        throw new InvalidImport("Alege un fișier CSV de maximum 80 KB.");
      next=(await api.post("/v1/staff/showroom-imports/{kind}",{params:{kind},body:{source:value("source"),csv:await file.text()}})).id;
    } else if (verb==="apply") {
      next=(await api.post("/v1/staff/showroom-imports/{kind}/{id}/apply",{params:{kind,id:id??""},body:{reviewed:true}})).id;
    } else if (kind==="oem") {
      if (verb==="create") next=(await api.post("/v1/staff/showroom-oem",{body:oem()})).id;
      if (verb==="edit") await api.patch("/v1/staff/showroom-oem/{id}",{params,body:{...oem(),expectedRevision}});
      if (verb==="state") await api.patch("/v1/staff/showroom-oem/{id}/lifecycle",{params,body:{expectedRevision,reason:value("reason"),
        status:choose("status",["draft","review","verified","conflict","rejected","archived","publish","withdraw"] as const)}});
    } else {
      if (verb==="create") next=(await api.post("/v1/staff/showroom-documents",{body:{
        ...document(),association:value("target")?association():undefined,supersedesId:uuid("supersedesId")}})).id;
      if (verb==="edit") await api.patch("/v1/staff/showroom-documents/{id}",{params,body:{...document(),expectedRevision}});
      if (verb==="state") await api.patch("/v1/staff/showroom-documents/{id}/lifecycle",{params,body:{
        expectedRevision,status:choose("status",["draft","review","published","archived"] as const)}});
      if (verb==="association") await api.patch("/v1/staff/showroom-documents/{id}/associations",{params,body:{
        ...association(),expectedRevision,removeId:uuid("removeId")}});
    }
  } catch(error) {return {message:problem(error,verb==="import"?"import":"record")};}
  revalidatePath("/operatiuni/[[...slug]]","page");
  if (verb==="import"||verb==="apply") redirect(link(base,{tab:"importuri",lot:next,salvat:"1"}));
  redirect(link(base+"/"+next,{tab:verb==="create"?undefined:tab,salvat:"1"}));
}
function problem(error:unknown,operation:"record"|"import"|"file"="record") {
  if(error instanceof InvalidImport)return error.message;
  if (error instanceof ApiError) {
    if (error.status===403) return "Contul tău nu are permisiunea necesară.";
    if (error.status===409) return "Verifică starea, dovezile, revizia sau înregistrările deja existente.";
    if (error.status===400) {
      if (operation==="file") return "Fișierul nu a putut fi validat. Alege un document PDF sau o imagine PNG, JPG ori WebP intactă.";
      if (operation==="import") return "Verifică antetul șablonului, câmpurile obligatorii și limita de 150 de rânduri.";
      return "Verifică formatul și câmpurile obligatorii.";
    }
    if (error.status===503) return "Stocarea fișierelor este indisponibilă.";
  }
  return "Operațiunea nu a putut fi confirmată. Verifică selecția și reîncearcă.";
}
type FileInput=paths["/v1/staff/showroom-documents/{id}/upload"]["post"]["requestBody"]["content"]["application/json"];
export async function prepareFile(id:string,input:FileInput) {
  const {api}=await requireSession();
  try {return {result:await api.post("/v1/staff/showroom-documents/{id}/upload",{params:{id},body:input})};}
  catch(error) {return {error:problem(error,"file")};}
}
export async function finishFile(id:string,expectedRevision:number,uploadId:string) {
  const {api}=await requireSession();
  try {
    await api.post("/v1/staff/showroom-documents/{id}/upload/complete",{params:{id},body:{expectedRevision,uploadId}});
    revalidatePath("/operatiuni/[[...slug]]","page");
    return {ok:true};
  } catch(error) {return {error:problem(error,"file")};}
}
