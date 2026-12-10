"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "../../../../packages/api-client";
import { requireSession } from "../../lib/session";
import { reference } from "../../lib/presentation";
import type { MutationResult } from "../../lib/mutation";
import { keys,link } from "../showroom/model";
import { jobStates,lineTypes,areas } from "./operations-model";
import { categoryNames } from "./model";

type Action="jobCreate"|"jobEdit"|"jobStage"|"quality"|"operation"|"time"|"quoteCreate"|"quoteEdit"|"quoteState"|"line"|"lineRemove"|
  "partCreate"|"warehouse"|"hold"|"issue"|"disposition"|"procurement"|"procureState"|"historyCreate"|"addendum";
export async function operationCommand(action:Action,id:string|undefined,tab:string,_:MutationResult,form:FormData):Promise<MutationResult> {
  const {api}=await requireSession();
  const field=(key:string)=>String(form.get(key)??"").trim();
  const uuid=(key:string)=>reference(field(key))??null;
  const opt=(key:string)=>field(key)||null;
  const num=(key:string)=>Number(field(key));
  const pick=<const T extends string>(key:string,options:readonly T[])=>{
    const selected=options.find(item=>item===field(key));
    if (!selected) throw new Error();
    return selected;
  };
  const portion=(key:string,scale:number) => {
    const input=field(key).replace(",",".");
    if (!new RegExp("^\\d{1,10}(?:\\.\\d{1,"+scale+"})?$").test(input)) throw new Error();
    const [whole,fraction=""]=input.split(".");
    return String(BigInt(whole)*10n**BigInt(scale)+BigInt(fraction.padEnd(scale,"0")));
  };
  const params={id:id??""},expectedRevision=num("revision");
  let next=id,base:string=areas.jobs;
  try {
    if (action==="jobCreate") {
      const output=await api.post("/v1/staff/workshop/orders",{body:{appointmentId:uuid("appointmentId")??"",locationId:uuid("locationId")??"",summary:field("summary")}});
      next=output.id;
    } else if (action==="jobEdit") {
      await api.patch("/v1/staff/workshop/jobs/{id}",{params,body:{
        expectedRevision,summary:field("summary"),technicianId:uuid("technicianId"),diagnosis:field("diagnosis"),expectedOn:opt("expectedOn")}});
    } else if (action==="jobStage") {
      await api.patch("/v1/staff/workshop/jobs/{id}/stage",{params,body:{expectedRevision,
        stage:pick("stage",keys(jobStates).filter((key):key is Exclude<keyof typeof jobStates,"completed">=>key!=="completed")),note:field("note")}});
    } else if (action==="quality") {
      await api.patch("/v1/staff/workshop/jobs/{id}/quality",{params,body:{expectedRevision,passed:pick("passed",["yes","no"])==="yes",note:field("note")}});
    } else if (action==="operation") {
      await api.post("/v1/staff/workshop/jobs/{id}/operations",{params,body:{expectedRevision,id:uuid("operationId")??undefined,
        label:field("label"),notes:field("note"),plannedMinutes:opt("minutes")?num("minutes"):null,technicianId:uuid("technicianId"),
        status:pick("status",["pending","in_progress","completed","cancelled"])}});
    } else if (action==="time") {
      await api.post("/v1/staff/workshop/jobs/{id}/time",{params,body:{operationId:uuid("operationId")??"",
        action:pick("timeAction",["start","stop","manual"]),minutes:opt("minutes")?num("minutes"):null,note:field("note")}});
    } else if (["quoteCreate","quoteEdit","quoteState","line","lineRemove"].includes(action)) {
      base=areas.quotations;
      if (action==="quoteCreate"||action==="quoteEdit") {
        const values={currency:pick("currency",["RON","EUR"]),scope:field("scope"),validUntil:opt("validUntil")};
        if (action==="quoteCreate") next=(await api.post("/v1/staff/workshop/quotations",{body:{...values,orderId:uuid("orderId")??""}})).id;
        else await api.patch("/v1/staff/workshop/quotations/{id}",{params,body:{...values,expectedRevision}});
      } else if (action==="quoteState") {
        next=(await api.patch("/v1/staff/workshop/quotations/{id}/lifecycle",{params,body:{expectedRevision,
          action:pick("quoteAction",["issue","accept","withdraw","reject","revision","hold","resume"]),reference:opt("reference")??undefined,
          method:opt("method")?pick("method",["in_person","written","phone","other"]):undefined,reason:opt("reason")??undefined}})).id;
      } else if (action==="line") {
        await api.post("/v1/staff/workshop/quotations/{id}/lines",{params,body:{
          id:uuid("lineId")??undefined,expectedRevision,kind:pick("kind",keys(lineTypes)),skuId:uuid("skuId"),operationId:uuid("operationId"),
          description:field("description"),quantity:Number(portion("quantity",3)),unitMinor:portion("amount",2),
          discount:opt("discount")?Number(portion("discount",2)):0,vat:Number(portion("vat",2)),taxReference:field("taxReference"),priceReference:field("priceReference")}});
      } else {
        await api.patch("/v1/staff/workshop/quotations/{id}/lines/{lineId}",{params:{...params,lineId:uuid("lineId")??""},body:{expectedRevision}});
      }
    } else if (action==="historyCreate"||action==="addendum") {
      base=areas.history;
      if (action==="historyCreate") next=(await api.post("/v1/staff/workshop/service-history",{body:{
        locationId:uuid("locationId")??"",day:field("day"),category:pick("category",[...keys(categoryNames),"warranty","campaign"]),
        customerId:uuid("customerId")??"",vehicle:field("vehicle"),summary:field("summary"),sourceReference:field("sourceReference")}})).id;
      else await api.post("/v1/staff/workshop/service-history/{id}/addenda",{params,body:{
        kind:pick("kind",["correction","recommendation"]),note:field("note"),reference:field("reference"),dueOn:opt("dueOn")}});
    } else {
      base=areas.parts;
      if (action==="partCreate") next=(await api.post("/v1/staff/workshop/parts",{body:{
        workshopId:uuid("workshopId")??"",orderId:uuid("orderId"),variantId:uuid("variantId"),title:field("title"),quantity:num("quantity"),note:field("note")}})).id;
      else if (action==="warehouse") await api.post("/v1/staff/workshop/parts/warehouse",{body:{workshopId:uuid("workshopId")??"",warehouseId:uuid("warehouseId")??""}});
      else if (action==="hold") await api.post("/v1/staff/workshop/parts/{id}/holds",{params,body:{
        reservationId:uuid("opId")??randomUUID(),quantity:num("quantity"),duration:num("duration"),reference:field("reference")}});
      else if (action==="issue") await api.patch("/v1/staff/workshop/parts/{id}/holds",{params,body:{
        reservationId:uuid("reservationId")??"",action:pick("issueAction",["release","issue"])}});
      else if (action==="disposition") await api.post("/v1/staff/workshop/parts/{id}/issues/{issueId}",{params:{...params,issueId:uuid("issueId")??""},body:{
        id:uuid("opId")??randomUUID(),kind:pick("disposition",["returned","consumed","defective"]),quantity:num("quantity"),reference:field("reference")}});
      else if (action==="procurement") await api.post("/v1/staff/workshop/parts/{id}/procurement",{params,body:{
        supplierId:uuid("supplierId"),quantity:num("quantity"),reference:field("reference")}});
      else await api.patch("/v1/staff/workshop/parts/{id}/procurement/{procurementId}",{params:{...params,procurementId:uuid("procurementId")??""},body:{
        status:pick("status",["closed","cancelled"])}});
    }
  } catch(error) {
    if (error instanceof ApiError&&error.status===409) return {message:"Operațiunea intră în conflict cu starea sau datele curente. Verifică dependențele și reîncarcă fișa."};
    if (error instanceof ApiError&&error.status===403) return {message:"Contul tău nu are permisiunile necesare."};
    return {message:"Verifică datele obligatorii, valorile și referințele introduse."};
  }
  revalidatePath("/operatiuni/[[...slug]]","page");
  redirect(link(base+(next?"/"+next:""),{tab,salvat:"1"}));
}
