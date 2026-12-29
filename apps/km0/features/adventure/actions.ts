"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ApiError } from "../../../../packages/api-client";
import type { operations } from "../../../../packages/contracts/api";
import type { MutationResult } from "../../lib/mutation";
import { requireSession } from "../../lib/session";
import type { AdventureWrite } from "./config";
import { experienceContent } from "./experience-write";
import { destinationContent } from "./destination-write";

type Body<K extends keyof operations> = operations[K] extends {requestBody:{content:{"application/json":infer T}}} ? T : never;
type Operation = "record" | "publish" | "gpx" | "approve" | "evidence" | "access-authority" | "withdraw" | "restriction" | "media" | "media-edit" | "media-visibility" | "recommendation" |
  "organiser" | "session" | "enquiry" | "participation" | "attendance" | "discovery";

function text(form: FormData, name: string) {
  const entry = form.get(name);
  return typeof entry === "string" ? entry.trim() : "";
}

const selectedIds = (form:FormData,name:string) =>
  form.getAll(name).filter((value): value is string=>typeof value==="string" && !!value);
const rows = (value:string) => value.split("\n").map(line=>line.trim()).filter(Boolean);
const fields = (line:string) => line.split("|").map(value=>value.trim());
const points = (value:string) => rows(value).map(line=>{
  const [name,...parts] = fields(line);
  if (parts.length<3) return {name, description:parts.join(" | ")||undefined};
  const [latitude,longitude] = parts.splice(-2);
  return {name,description:parts.join(" | ")||undefined,position:latitude||longitude?{latitude:Number(latitude||NaN),longitude:Number(longitude||NaN)}:undefined};
});

function content(form: FormData, previous: Record<string,unknown> = {}): AdventureWrite {
  const read = (name: string) => text(form,name);
  const optional = (name: string) => read(name) || undefined;
  const number = (name: string) => optional(name) === undefined ? undefined : Number(read(name));
  const jsonDefaults = Object.fromEntries(Object.entries(previous).filter(([key]) => key !== "subtitle"));
  const kind = read("kind") as AdventureWrite["kind"];
  const makeRange = (prefix:string) => {
    const min = number(prefix+"Min"), max = number(prefix+"Max");
    return min===undefined&&max===undefined?undefined:{min:min??NaN,max:max??NaN};
  };
  const discovery = { seasons:rows(read("seasons")), discoveryRank:number("discoveryRank"), planningDurationMinutes:makeRange("planningDuration") };
  const blocks = [
    ["introduction","Introducere"],["highlights","Repere"],["expectations","Ce vei face"],["practical","Informații practice"],
    ["safety","Siguranță"],["equipment","Echipament"],["faq","Întrebări frecvente"],["related","Conținut asociat"],
  ] as const;
  const common = {
    slug:read("slug"),title:read("title"),summary:read("summary"),subtitle:optional("subtitle"),
    universes:form.getAll("universe") as AdventureWrite["universes"],featured:form.has("featured"),
    editorialConcept:kind!=="destination"&&form.has("editorialConcept"),
    guideIds:form.has("showGuides")?selectedIds(form,"guideId"):undefined,
    seoTitle:optional("seoTitle"),seoDescription:optional("seoDescription"),expectedRevision:number("revision"),
    disciplines:read("disciplines").split("\n").filter(Boolean).map(line => {
      const [universe,...discipline] = line.split("/");
      return {universe:universe.trim() as AdventureWrite["universes"][number],discipline:discipline.join("/").trim()};
    }),
    blocks:blocks.flatMap(([type,heading]) => optional(type==="safety"?"blockSafety":type) ? [{type,heading,text:read(type==="safety"?"blockSafety":type)}] : []),
    links:(["destination","route","related"] as const).flatMap(role => form.getAll("link-" + role)
      .filter((value): value is string => typeof value === "string" && !!value).map(id => ({id,role}))),
  };
  if (kind === "destination") {
    const latitude = number("latitude"), longitude = number("longitude");
    return { ...common,kind,details:{ ...jsonDefaults,geographyType:optional("geographyType"),surfaceHectares:number("surfaceHectares"),geographySource:optional("geographySource"),
      countryCode:optional("countryCode"),region:optional("region"),locality:optional("locality"),
      sortOrder:number("sortOrder"),position:latitude === undefined && longitude === undefined ? undefined : {latitude:latitude!,longitude:longitude!},
      points:points(read("points")),
    } };
  }
  if (kind === "route") return { ...common,kind,details:{ ...jsonDefaults,...discovery,activity:optional("activity"),
    type:optional("routeType") as Extract<AdventureWrite,{kind:"route"}>["details"]["type"],
    difficulty:optional("difficulty"),assessmentSource:optional("assessmentSource"),distanceMeters:number("distanceMeters"),
    durationMinutes:number("durationMinutes"),elevationGainMeters:number("elevationGainMeters"),elevationLossMeters:number("elevationLossMeters"),
    minimumElevationMeters:number("minimumElevationMeters"),maximumElevationMeters:number("maximumElevationMeters"),
    technicalDifficulty:optional("technicalDifficulty"),surfaces:rows(read("surfaces")),
    electricSuitability:read("electricSuitability")==="yes"?true:read("electricSuitability")==="no"?false:undefined,
    planningDistanceMeters:makeRange("planningDistance"),
    stages:rows(read("stages")).map(line=>{const [title,...description]=fields(line); return {title,description:description.join(" | ")};}),
    points:points(read("points")),
  } };
  const amount = number("price");
  return { ...common,kind,organiserId:optional("organiserId"),supportingOrganisers:form.getAll("supportingOrganiser").filter((value):value is string=>typeof value==="string"&&!!value),
    dailyTipIds:form.has("itinerary")?selectedIds(form,"dailyTip"):undefined,
    details:{ ...jsonDefaults,...discovery,
      ...(form.has("itinerary")?{
        itinerary:JSON.parse(read("itinerary")),nights:number("nights"),audience:optional("audience"),activity:optional("activity"),
        difficulty:optional("difficulty"),technicalDifficulty:optional("technicalDifficulty"),assessmentSource:optional("assessmentSource"),
        points:points(read("points")),featuredMediaId:optional("featuredMediaId"),kitMediaId:optional("kitMediaId"),
        verification:optional("notes")?{notes:read("notes"),verifiedOn:optional("verifiedOn")}:undefined,
      }:{}),type:optional("experienceType"),participationLevel:optional("participationLevel"),
      minimumAge:number("minimumAge"),durationMinutes:number("durationMinutes"),minimumParticipants:number("minimumParticipants"),
      maximumParticipants:number("maximumParticipants"),eligibility:optional("eligibility"),safety:optional("safety"),
      cancellation:optional("cancellation"),schedule:optional("schedule"),meetingInstructions:optional("meetingInstructions"),
      operationalStatus:(optional("operationalStatus")??"planning") as "active" | "planning" | "paused" | "ended",
      mode:(optional("mode")??(common.editorialConcept?"information":"interest")) as "interest" | "participation" | "information" | "external",
      pricing:(optional("pricing")??"unannounced") as "unannounced" | "free" | "indicative" | "on_request",
      indicativePrice:amount === undefined ? undefined : {amountMinor:Math.round(amount*100),currency:read("currency")},
    } };
}

export async function mutate(operation: Operation, path: string, id: string | undefined, _state: MutationResult, form: FormData): Promise<MutationResult> {
  const { api,principal } = await requireSession();
  const read = (key: string) => text(form,key);
  const optional = (key: string) => read(key) || undefined;
  const number = (key: string) => optional(key) === undefined ? undefined : Number(read(key));
  const params = {id:id ?? ""};
  let created: string | undefined;
  try {
    switch (operation) {
      case "discovery":
        await api.patch("/v1/staff/adventure/discovery/{universe}",{
          params:{universe:read("universe") as AdventureWrite["universes"][number]},
          body:{expectedRevision:Number(read("revision")),featuredExperienceId:optional("featuredExperienceId")??null,
            featuredFrom:optional("featuredFrom")??null,featuredUntil:optional("featuredUntil")??null,guideIds:selectedIds(form,"guideId")},
        });
        break;
      case "record": {
        const previous = id ? await api.get("/v1/staff/adventure/records/{id}",{params}) : undefined;
        const body = read("kind")==="destination" && form.has("destinationTab")
          ? destinationContent(form,previous) : form.has("experienceTab")?experienceContent(form,previous):content(form,previous?.details);
        if (previous && body.kind==="experience" && !form.has("experienceTab")) {
          // Preserve repeated blocks, custom headings and order when saving another tab.
          const changed = new Map(body.blocks?.map(block=>[block.type,block]));
          const last = new Map(previous.blocks.map((block,index)=>[block.type,index]));
          body.blocks = previous.blocks.flatMap((block,index)=>{
            if(last.get(block.type)!==index)return [block];
            const replacement=changed.get(block.type);
            changed.delete(block.type);
            return replacement?[{...block,text:replacement.text}]:[];
          }).concat([...changed.values()]);
        }
        if (id) await api.patch("/v1/staff/adventure/records/{id}",{params,body});
        else created = (await api.post("/v1/staff/adventure/records",{body})).id;
        break;
      }
      case "publish":
        await api.patch("/v1/staff/adventure/records/{id}/publication",{params,body:{
          expectedRevision:Number(read("revision")),publication:read("publication") as Body<"publishAdventureRecord">["publication"],
        }});
        break;
      case "gpx": {
        const file = form.get("file");
        if (!(file instanceof File) || !file.size || file.size > 90000) return {message:"Selectează un fișier GPX de maximum 90 KB."};
        await api.post("/v1/staff/adventure/routes/{id}/versions",{params,body:{gpx:await file.text(),
          sourceReference:read("source"),expectedRevision:Number(read("revision"))}});
        break;
      }
      case "approve":
        await api.post("/v1/staff/adventure/routes/{id}/versions/{version}/approval",{params:{...params,version:read("version")}});
        break;
      case "access-authority":
        await api.patch("/v1/staff/adventure/routes/{id}/access-authority",{params,body:{
          authority:form.has("removeAuthority") ? null : {
            institution:read("institution"),phone:read("phone"),website:read("website"),
          },
        }});
        break;
      case "evidence":
        await api.post("/v1/staff/adventure/routes/{id}/verifications",{params,body:{
          versionId:optional("version"),expectedRevision:number("revision"),result:read("result") as Body<"verifyAdventureAccess">["result"],type:read("type"),
          sourceName:read("sourceName"),sourceUrl:optional("sourceUrl"),reference:optional("reference"),notes:optional("notes"),validUntil:read("validUntil"),
          evidenceMediaId:optional("evidenceMediaId"),confirmedAt:optional("confirmedAt"),
          authorityContact:optional("authorityContact"),segmentReference:optional("segmentReference"),
          publicConditions:optional("publicConditions"),
        }});
        break;
      case "withdraw":
        await api.patch("/v1/staff/adventure/routes/{id}/verifications/{verification}/withdrawal",{
          params:{...params,verification:read("verification")},body:{reason:read("reason")},
        });
        break;
      case "restriction":
        await api.post("/v1/staff/adventure/routes/{id}/restrictions",{params,body:{
          versionId:read("version"),kind:read("restriction") as Body<"restrictAdventureAccess">["kind"],activity:optional("activity"),
          description:read("description"),sourceReference:read("source"),effectiveFrom:optional("from"),effectiveUntil:optional("until"),
          recurringRule:optional("recurringRule"),segmentReference:optional("segment"),
        }});
        break;
      case "media": {
        const file = form.get("file");
        const upload = file instanceof File && file.size ? file : undefined;
        if (upload && upload.size > 67000) return {message:"Fișierul depășește 67 KB. Pentru imagini mari folosește o referință HTTPS."};
        await api.post("/v1/staff/adventure/records/{id}/media",{params,body:{
          role:read("role") as Body<"addAdventureMedia">["role"],reference:optional("reference"),
          data:upload ? Buffer.from(await upload.arrayBuffer()).toString("base64") : undefined,
          mime:upload?.type as Body<"addAdventureMedia">["mime"],provenance:read("provenance"),
          rights:read("rights") as Body<"addAdventureMedia">["rights"],illustrative:form.has("illustrative"),licenseUrl:optional("licenseUrl"),
          alt:optional("alt"),caption:optional("caption"),credit:optional("credit"),position:number("position"),
        }});
        break;
      }
      case "media-edit":
        await api.patch("/v1/staff/adventure/records/{id}/media/{asset}",{params:{...params,asset:read("asset")},body:{
          rights:read("rights") as Body<"updateAdventureMedia">["rights"],caption:optional("caption"),
          alt:optional("alt"),credit:optional("credit"),makeHero:form.has("makeHero"),provenance:optional("provenance"),illustrative:form.has("editIllustration")?form.has("illustrative"):undefined,position:number("position"),
          licenseUrl:form.has("licenseUrl")?optional("licenseUrl")??null:undefined,
        }});
        break;
      case "media-visibility": {
        const record=await api.get("/v1/staff/adventure/records/{id}",{params});
        const item=record.media.find(media=>media.id===read("asset"));
        if (!["destination","experience"].includes(record.kind)||!item) return {message:"Materialul nu este disponibil în această destinație."};
        await api.patch("/v1/staff/adventure/records/{id}/media/{asset}",{params:{...params,asset:item.id},body:{
          rights:item.rights as Body<"updateAdventureMedia">["rights"],caption:item.caption??undefined,alt:item.alt??undefined,
          credit:item.credit??undefined,detached:form.has("detach"),
        }});
        break;
      }
      case "recommendation":
        if (read("recommendation")) {
          await api.patch("/v1/staff/adventure/records/{id}/recommendations/{recommendation}",{
            params:{...params,recommendation:read("recommendation")},
            body:form.has("remove")?{remove:true}:{role:read("role") as Body<"addAdventureRecommendation">["role"],notes:optional("notes")},
          });
          break;
        }
        await api.post("/v1/staff/adventure/records/{id}/recommendations",{params,body:{
          role:read("role") as Body<"addAdventureRecommendation">["role"],target:read("target") as Body<"addAdventureRecommendation">["target"],
          id:read("targetId"),notes:optional("notes"),
        }});
        break;
      case "organiser": {
        const body: Body<"createAdventureOrganiser"> = {name:read("name"),kind:read("kind") as Body<"createAdventureOrganiser">["kind"],
          partnerId:optional("partnerId"),description:optional("description"),website:optional("website"),publicContact:optional("publicContact"),
          internalContact:optional("internalContact"),notes:optional("notes"),verified:form.has("verified"),
          relationship:read("relationship") as Body<"createAdventureOrganiser">["relationship"],expectedRevision:number("revision")};
        if (id) await api.patch("/v1/staff/adventure/organisers/{id}",{params,body});
        else created = (await api.post("/v1/staff/adventure/organisers",{body})).id;
        break;
      }
      case "session": {
        const amount = number("price");
        const body: Body<"createAdventureSession"> = {experienceId:read("experienceId"),locationId:optional("locationId"),
          organiserId:optional("organiserId"),meetingPoint:optional("meetingPoint"),startsAt:read("startsAt"),endsAt:read("endsAt"),timezone:read("timezone"),
          opensAt:optional("opensAt"),closesAt:optional("closesAt"),capacity:Number(read("capacity")),minimumParticipants:number("minimumParticipants"),
          status:read("status") as Body<"createAdventureSession">["status"],expectedRevision:number("revision"),
          cancellationReason:optional("cancellationReason"),price:amount === undefined ? undefined : {amountMinor:Math.round(amount*100),currency:read("currency")}};
        if (id) await api.patch("/v1/staff/adventure/sessions/{id}",{params,body});
        else created = (await api.post("/v1/staff/adventure/sessions",{body})).id;
        break;
      }
      case "enquiry":
        await api.patch("/v1/staff/adventure/enquiries/{id}",{params,body:{
          status:optional("status") as Body<"updateAdventureEnquiry">["status"],
          assignedTo:form.has("assignMe") ? principal.id : form.has("unassign") ? null : undefined,
          note:optional("note"),
        }});
        break;
      case "participation":
        await api.post("/v1/staff/adventure/enquiries/{id}/participation",{params,body:{status:read("status") as Body<"changeAdventureParticipation">["status"]}});
        break;
      case "attendance":
        await api.post("/v1/staff/adventure/enquiries/{id}/attendance",{params,body:{attendance:read("attendance") as Body<"recordAdventureAttendance">["attendance"]}});
        break;
    }
  } catch (error) {
    unstable_rethrow(error);
    return {message:error instanceof ApiError ? error.validation.join(" ") || error.message : "Datele nu au putut fi salvate."};
  }
  revalidatePath("/operatiuni","layout");
  if (created) redirect(path + "/" + created);
  return {message:"Modificarea a fost salvată.",saved:true};
}
