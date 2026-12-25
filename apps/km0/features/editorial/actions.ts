"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import type { operations } from "../../../../packages/contracts/api";
import type { MutationResult } from "../../lib/mutation";
import { requireSession } from "../../lib/session";

type Body<T extends keyof operations> = operations[T] extends {requestBody:{content:{"application/json":infer B}}} ? B : never;
export type DraftInput = Body<"editEditorialArticle">;
export type LifecycleInput = Body<"advanceEditorialArticle">;
export type CreateInput = Body<"createEditorialArticle">;
const base = "/operatiuni/adventure-articole";

function feedback(error:unknown) {
  if (error instanceof ApiError) return error.validation.length ? error.validation.join(" · ") : error.message;
  return "Operațiunea nu a putut fi finalizată.";
}

export async function newArticle(_previous:MutationResult,form:FormData):Promise<MutationResult> {
  const {api} = await requireSession();
  const title = String(form.get("title") ?? "").trim();
  const rawSlug = String(form.get("slug") ?? "").trim();
  const slug = rawSlug || title.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase()
    .replace(/[^a-z0-9]+/g,"-").slice(0,100).replace(/^-|-$/g,"");
  const body:CreateInput = {
    title,slug,template:String(form.get("template")) as CreateInput["template"],
    primaryUniverse:String(form.get("primaryUniverse")) as CreateInput["primaryUniverse"],
  };
  let id:string;
  try { ({id} = await api.post("/v1/staff/adventure/editorial/articles",{body})); }
  catch (error) { return {message:feedback(error)}; }
  revalidatePath(base);
  redirect(base+"/"+id);
}

export async function saveArticle(id:string,body:DraftInput) {
  const {api} = await requireSession();
  try {
    await api.patch("/v1/staff/adventure/editorial/articles/{id}",{params:{id},body});
    revalidatePath(base+"/"+id);
    revalidatePath(base);
    return {ok:true,message:"Ciorna a fost salvată."};
  } catch (error) { return {ok:false,message:feedback(error)}; }
}

export async function advanceArticle(id:string,body:LifecycleInput) {
  const {api} = await requireSession();
  try {
    await api.patch("/v1/staff/adventure/editorial/articles/{id}/lifecycle",{params:{id},body});
    revalidatePath(base+"/"+id);
    revalidatePath(base);
    return {ok:true,message:"Starea editorială a fost actualizată."};
  } catch (error) { return {ok:false,message:feedback(error)}; }
}

export async function uploadArticleMedia(id:string,form:FormData) {
  const {api} = await requireSession();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return {ok:false,message:"Selectează o imagine."};
  const mime = (["image/jpeg","image/png","image/webp"] as const).find(type=>type===file.type);
  if (!mime || file.size>67500) return {ok:false,message:"Alege o imagine JPG, PNG sau WebP de maximum 67,5 KB pentru încărcarea directă."};
  try {
    const {id:asset} = await api.post("/v1/staff/adventure/editorial/articles/{id}/media",{params:{id},body:{
      role:"gallery",mime,data:Buffer.from(await file.arrayBuffer()).toString("base64"),rights:"pending",position:0,
      provenance:String(form.get("provenance")??""),alt:String(form.get("alt")??"")||undefined,illustrative:form.get("illustrative")==="on",
    }});
    return {ok:true,asset,message:"Imagine încărcată. Drepturile așteaptă aprobarea."};
  } catch (error) { return {ok:false,message:feedback(error)}; }
}

export async function articleMediaRights(id:string,asset:string,rights:"cleared"|"restricted",alt?:string) {
  const {api} = await requireSession();
  try {
    await api.patch("/v1/staff/adventure/editorial/articles/{id}/media/{asset}",{params:{id,asset},body:{rights,alt}});
    revalidatePath(base+"/"+id);
    return {ok:true,message:"Drepturile imaginii au fost actualizate."};
  } catch (error) { return {ok:false,message:feedback(error)}; }
}
