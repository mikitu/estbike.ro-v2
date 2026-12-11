"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import type { operations } from "../../../../packages/contracts/api";
import type { MutationResult } from "../../lib/mutation";
import { reference } from "../../lib/presentation";
import { requireSession } from "../../lib/session";

type Input = operations["createVehicleFitment"]["requestBody"]["content"]["application/json"];
type Revision = { id: string; revision: string };

export async function saveFitment(modelId:string, back:string, target:Revision|null, review:boolean,
  _:MutationResult, form:FormData):Promise<MutationResult> {
  const {api}=await requireSession();
  const text=(key:string)=>String(form.get(key)??"").trim();
  const value=(key:string)=>text(key)||null;
  const number=(key:string)=>text(key)?Number(text(key)):null;
  const all=(key:string)=>form.getAll(key).map(item=>String(item));
  try {
    if (review && target) {
      const status=text("review");
      if (status!=="verified"&&status!=="rejected") return {message:"Alege rezultatul verificării."};
      await api.patch("/v1/staff/showroom-manager/models/{id}/fitment/{association}/review",{
        params:{id:modelId,association:target.id},body:{expectedRevision:target.revision,status,reason:text("reason")},
      });
    } else {
      const productId=reference(text("productId"));
      if (!productId) return {message:"Alege un produs din catalog."};
      const applicability=text("applicability") as Input["applicability"];
      const fitment:Input={
        productId,productVariantId:reference(text("productVariantId"))??null,applicability,
        configurationIds:applicability==="configurations"?all("configurationId"):[],
        excludedConfigurationIds:all("excludedConfigurationId"),
        fromYear:applicability==="years"?number("fromYear"):null,toYear:applicability==="years"?number("toYear"):null,
        origin:text("origin") as Input["origin"],usage:text("usage") as Input["usage"],
        verdict:text("verdict") as Input["verdict"],conditions:value("conditions"),exclusions:value("exclusions"),
        notes:value("notes"),requiredComponentIds:all("requiredComponentId"),
        evidenceType:text("evidenceType") as Input["evidenceType"],evidence:text("evidence"),
        documentId:reference(text("documentId"))??null,documentPage:number("documentPage"),
      };
      if (target) {
        await api.patch("/v1/staff/showroom-manager/models/{id}/fitment/{association}",{
          params:{id:modelId,association:target.id},body:{expectedRevision:target.revision,fitment},
        });
      } else {
        await api.post("/v1/staff/showroom-manager/models/{id}/fitment",{params:{id:modelId},body:fitment});
      }
    }
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status===403) return {message:"Contul tău nu are acces la această operațiune."};
      if (error.status===409) {
        const detail=error.message+" "+error.validation.join(" ");
        if (/mode|eligib/i.test(detail)) return {message:"Configurează tipul de compatibilitate în fișa produsului."};
        if (/OEM/i.test(detail)) return {message:"Verifică referințele și verdictul în Accesorii OEM pentru fiecare configurație."};
        if (/overlap/i.test(detail)) return {message:"Există deja o asociere care se suprapune. Editează asocierea existentă."};
        if (/Demonstration/.test(detail)) return {message:"Datele demonstrative și configurațiile arhivate nu pot fi verificate."};
        return {message:"Asocierea, configurațiile sau dovada s-au schimbat. Reîncarcă și verifică datele."};
      }
      if (error.status===400) return {message:"Verifică selecția, anii modelului și dovada. Pentru un verdict condiționat, completează condițiile."};
      if (error.status===404) return {message:"Asocierea sau modelul nu mai este disponibil."};
    }
    return {message:"Salvarea nu a reușit. Încearcă din nou."};
  }
  revalidatePath("/operatiuni");
  redirect(back+(back.includes("?")?"&":"?")+"fitmentSaved=1");
}
