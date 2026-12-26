"use server";

import { cookies } from "next/headers";
import { ApiError } from "../../../../packages/api-client";
import { adventureClient } from "../../lib/adventure-hub";
import { accountSessionCookie } from "../../lib/website-account";

export type EnquiryContext = {kind:"interest"|"information"|"participation"; contentId?:string};

export async function sendAdventureEnquiry(context:EnquiryContext, form:FormData, captchaToken:string, key:string) {
  const text=(field:string)=>String(form.get(field)??"").trim();
  const client=await adventureClient();
  if (!client) return {error:"Solicitările sunt indisponibile momentan. Încearcă din nou."};
  if (!form.has("consent")) return {error:"Confirmă că ai citit informarea privind datele personale."};
  try {
    const token=(await cookies()).get(accountSessionCookie)?.value;
    const receipt=await client.submit({
      ...context,name:text("name"),email:text("email"),phone:text("phone")||undefined,message:text("message")||undefined,
      sessionId:context.kind==="participation"?text("sessionId"):undefined,
      participantCount:context.kind==="participation"?Number(text("participantCount")):undefined,
      experienceLevel:text("experienceLevel")||undefined,captchaToken,consentAccepted:true,consentReference:"adventure-intake-v1",
    },key,token);
    return {id:receipt.id};
  } catch (error) {
    if (error instanceof ApiError && [400,403,409,429].includes(error.status)) {
      return {error:error.status===400?"Verifică datele completate și încearcă din nou.":error.message};
    }
    return {error:"Solicitarea nu a putut fi trimisă. Încearcă din nou."};
  }
}
