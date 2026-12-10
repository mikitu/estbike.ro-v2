"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import type { MutationResult } from "../../lib/mutation";
import { requireSession } from "../../lib/session";
import { reference } from "../../lib/presentation";
import { keys,link } from "../showroom/model";
import { appointments,calendar,categoryNames,intake,intakeStates,priority,resourceTypes,vehicleTypes } from "./model";

export type WorkshopAction="create"|"intake"|"slot"|"cancel"|"arrived"|"no_show"|"hours"|"resource"|"block"|"unblock"|"assessment"|"intakeState"|"note"|"contact";
export async function workshopAction(operation:WorkshopAction,id:string|undefined,parent:"calendar"|"appointments"|"intake"|"team",
  state:Record<string,string|undefined>,_:MutationResult,form:FormData):Promise<MutationResult> {
  const {api}=await requireSession();
  const field=(key:string)=>String(form.get(key)??"").trim();
  const text=(key:string)=>field(key)||null;
  const uuid=(key:string)=>reference(field(key))??null;
  const integer=(key:string)=>field(key)?Number(field(key)):null;
  const pick=<const T extends string>(fieldName:string,values:readonly T[])=>{
    const chosen=values.find(item=>item===field(fieldName));
    if (!chosen) throw new Error("selection");
    return chosen;
  };
  const minutes=(fieldName:string)=> {
    const value=field(fieldName);
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value)) throw new Error("hours");
    const [h,m]=value.split(":").map(Number);return h*60+m;
  };
  const expectedVersion=Number(field("version")),params={id:id??""};
  const locationId=uuid("locationId")??"",day=field("day"),technicianId=uuid("technicianId"),resourceId=uuid("resourceId");
  let created:string|undefined;
  try {
    if (operation==="create"||operation==="intake") {
      const body={customerId:uuid("customerId")??"",locationId,day,category:pick("category",keys(categoryNames)),description:field("description"),
        vehicle:{type:pick("vehicleType",vehicleTypes),manufacturer:field("manufacturer"),model:field("model"),
          year:text("vehicleYear")??undefined,version:text("vehicleVersion")??undefined}};
      created=operation==="intake"?(await api.post("/v1/staff/workshop/intake",{body:{...body,
        source:pick("source",["phone","email","in_person","other"])}})).id:
        (await api.post("/v1/staff/workshop/planning",{body})).id;
    } else if (operation==="slot") {
      await api.patch("/v1/staff/workshop/planning/{id}/slot",{params,body:{expectedVersion,locationId,day,technicianId,resourceId,
        begin:minutes("begin"),end:minutes("end"),confirm:field("confirm")==="on",note:field("note")}});
    } else if (operation==="cancel") {
      await api.patch("/v1/staff/workshop/planning/{id}/cancel",{params,body:{expectedVersion,reason:field("reason")}});
    } else if (operation==="arrived"||operation==="no_show") {
      await api.patch("/v1/staff/workshop/planning/{id}/reception",{params,body:{expectedVersion,outcome:operation,
        mileage:text("mileage")?.replace(",",".")??null,readingUnit:field("readingUnit")?pick("readingUnit",["km","h"]):null,
        registration:field("registration"),serial:field("serial"),issue:field("issue"),condition:field("condition"),reason:field("reason")}});
    } else if (operation==="hours") {
      await api.post("/v1/staff/workshop/planning/hours",{body:{locationId,technicianId,resourceId,weekday:Number(field("weekday")),
        open:minutes("begin"),close:minutes("end"),validFrom:text("validFrom")??undefined,validUntil:text("validUntil")??undefined}});
    } else if (operation==="resource") {
      await api.post("/v1/staff/workshop/planning/resources",{body:{locationId,id:uuid("resourceId")??undefined,
        name:field("name"),type:pick("resourceType",keys(resourceTypes)),active:field("active")!=="false",
        capacity:integer("capacity")??undefined}});
    } else if (operation==="block") {
      await api.post("/v1/staff/workshop/planning/blocks",{body:{locationId,technicianId,resourceId,day,begin:minutes("begin"),end:minutes("end"),reason:field("reason")}});
    } else if (operation==="unblock") {
      await api.patch("/v1/staff/workshop/planning/blocks/{id}",{params});
    } else if (operation==="assessment") {
      await api.patch("/v1/staff/workshop/intake/{id}",{params,body:{expectedVersion,assignedTo:uuid("assignedTo"),
        priority:field("priority")?pick("priority",keys(priority)):null,assessment:field("assessment"),estimateMinutes:integer("estimateMinutes"),followUp:text("followUp")}});
    } else if (operation==="intakeState") {
      const next=keys(intakeStates).filter((key):key is Exclude<keyof typeof intakeStates,"scheduled"|"cancelled">=>key!=="scheduled"&&key!=="cancelled");
      await api.patch("/v1/staff/workshop/intake/{id}/lifecycle",{params,body:{expectedVersion,state:pick("intakeState",next),reason:field("reason")}});
    } else {
      await api.post("/v1/staff/workshop/intake/{id}/activity",{params,body:{kind:operation,
        channel:operation==="contact"?pick("channel",["phone","email","in_person","other"]):null,outcome:field("outcome"),note:field("note")}});
    }
  } catch(error) {
    if (error instanceof ApiError&&error.status===409) return {message:"Intervalul sau starea a fost schimbată. Verifică programul, resursele și datele curente."};
    if (error instanceof ApiError&&error.status===403) return {message:"Contul tău nu are acces pentru această operațiune."};
    return {message:"Verifică selecțiile, orele și câmpurile obligatorii."};
  }
  revalidatePath("/operatiuni/[[...slug]]","page");
  if (created) redirect(operation==="intake"?link(intake+"/"+created,{salvat:"1"}):
    link(calendar,{day,locationId,event:created,edit:"1",salvat:"1"}));
  if (parent==="team") redirect(link("/operatiuni/echipa",{...state,salvat:"1"}));
  if (parent==="intake") redirect(link(intake+"/"+id,{...state,salvat:"1"}));
  if (parent==="appointments") redirect(link(appointments+"/"+id,{...state,salvat:"1"}));
  redirect(link(calendar,{...state,...(operation==="slot"?{day,locationId,event:id}:{}),salvat:"1"}));
}
