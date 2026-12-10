"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import type { MutationResult } from "../../lib/mutation";
import { reference } from "../../lib/presentation";
import { requireSession } from "../../lib/session";
import { keys,link,universeLabels } from "../showroom/model";
import { categoryNames } from "./model";

export type TeamMutation="member"|"competency"|"assign"|"certification"|"requirement"|"certificationRule";
export async function teamAction(operation:TeamMutation,id:string|undefined,state:Record<string,string|undefined>,
  _:MutationResult,form:FormData):Promise<MutationResult> {
  const field=(key:string)=>String(form.get(key)??"").trim();
  const selected=(key:string)=>reference(field(key))??null;
  const universe=keys(universeLabels).find(key=>key===field("universe"))??null;
  const {api}=await requireSession();
  const locationId=selected("locationId")??"",params={id:id??""};
  let member=id;
  try {
    if (operation==="member") {
      const result=await api.post("/v1/staff/workshop/technical-team/member",{body:{
        staffId:id??selected("staffId")??"",locationId,active:field("active")==="true",role:field("role"),
        universes:keys(universeLabels).filter(key=>form.getAll("universes").includes(key)),
        expectedRevision:field("revision")?Number(field("revision")):null,
      }});
      member=result.id;
    } else if (operation==="competency") {
      await api.post("/v1/staff/workshop/technical-team/competencies",{body:{name:field("name"),category:field("group"),
        manufacturerId:selected("manufacturerId"),universe}});
    } else if (operation==="assign") {
      await api.patch("/v1/staff/workshop/technical-team/member/{id}/competency",{params,body:{
        competencyId:selected("competencyId")??"",active:field("state")!=="inactive",verified:field("state")==="verified",note:field("note"),
      }});
    } else if (operation==="requirement"||operation==="certificationRule") {
      const category=keys(categoryNames).find(key=>key===field("category"));
      if (!category) return {message:"Alege serviciul."};
      const required=field("required")==="true";
      if (operation==="requirement") {
        await api.post("/v1/staff/workshop/technical-team/requirements",{body:{locationId,category,competencyId:selected("competencyId")??"",required}});
      } else {
        await api.post("/v1/staff/workshop/technical-team/certification-requirements",{body:{locationId,category,
          manufacturerId:selected("manufacturerId")??"",title:field("title"),required}});
      }
    } else {
      await api.post("/v1/staff/workshop/technical-team/member/{id}/certifications",{params,body:{
        id:selected("certificationId")??undefined,expectedRevision:field("revision")?Number(field("revision")):undefined,
        title:field("title"),issuer:field("issuer"),manufacturerId:selected("manufacturerId"),reference:field("reference"),
        issuedOn:field("issuedOn")||null,expiresOn:field("expiresOn")||null,indefinite:field("indefinite")==="on",
        verified:field("verified")==="on",active:field("active")==="true",notes:field("notes"),
      }});
    }
  } catch(error) {
    if (error instanceof ApiError&&error.status===403) return {message:"Contul tău nu are permisiune pentru această operațiune."};
    if (error instanceof ApiError&&error.status===409) return {message:"Există o modificare concurentă, o asociere duplicată sau o programare care necesită revizuire."};
    return {message:"Verifică selecțiile și câmpurile obligatorii."};
  }
  revalidatePath("/operatiuni/[[...slug]]","page");
  redirect(link("/operatiuni/echipa",{...state,salvat:"1",member,memberLocation:member?(locationId||state.memberLocation):undefined}));
}

export async function startCertificationUpload(id:string,filename:string,bytes:number) {
  const session=await requireSession();
  try {
    const result=await session.api.post("/v1/staff/workshop/certification-files/{id}",{params:{id},body:{filename,bytes}});
    return {result};
  } catch {return {error:"Încărcarea securizată nu este disponibilă."};}
}

export async function completeCertificationUpload(id:string,uploadId:string) {
  const session=await requireSession();
  try {
    await session.api.post("/v1/staff/workshop/certification-files/{id}/complete",{params:{id},body:{uploadId}});
    revalidatePath("/operatiuni/echipa");
    return {message:"Documentul a fost asociat."};
  } catch {return {message:"Fișierul nu a putut fi verificat."};}
}
