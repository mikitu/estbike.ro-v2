import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "../../../../../packages/api-client";
import "../../../../web/components/editorial/preview-fonts.css";
import { EditorialArticle } from "../../../../web/components/editorial/article";
import { requireSession } from "../../../lib/session";

export const dynamic = "force-dynamic";
export const metadata:Metadata = { title:"Previzualizare editorială",robots:{ index:false,follow:false } };

export default async function ArticlePreview({params,searchParams}:{
  params:Promise<{id:string}>;searchParams:Promise<{revision?:string}>;
}) {
  const {id} = await params;
  const {revision} = await searchParams;
  const {api} = await requireSession();
  const data = await api.get("/v1/staff/adventure/editorial/articles/{id}/preview",{
    params:{id},query:{revision:revision?Number(revision):undefined},
  }).catch(error=>{
    if (error instanceof ApiError && [400,403,404].includes(error.status)) notFound();
    throw error;
  });
  const origin = process.env.KM0_EDITORIAL_WEB_ORIGIN ?? (process.env.NODE_ENV==="development"?"http://127.0.0.1:3002":"https://web-1ntd.vercel.app");
  return <main><EditorialArticle data={data} preview assetOrigin={origin}/></main>;
}
