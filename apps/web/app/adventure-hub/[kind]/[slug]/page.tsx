import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AdventureHub } from "../../../../components/editorial";
import { AdventureDetail, AdventureUnavailable } from "../../../../components/adventure/hub";
import { adventurePaths, adventureRead, detailHref } from "../../../../lib/adventure-hub";

type Props={params:Promise<{kind:string;slug:string}>};
const load=cache(async (segment:string,slug:string)=>{
  const kind=(Object.keys(adventurePaths) as (keyof typeof adventurePaths)[]).find(key=>adventurePaths[key]===segment);
  if (!kind) notFound();
  return adventureRead(client=>client.detail(kind,slug));
});
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {kind,slug}=await params;
  const result=await load(kind,slug);
  const item=result.data;
  return item?{title:item.seoTitle??item.title,description:item.seoDescription??item.summary,
    alternates:{canonical:detailHref(item.kind,item.slug)},robots:item.isDemo?{index:false,follow:false}:undefined}:{title:"Adventure Hub"};
}
export default async function DetailPage({params}:Props) {
  const {kind,slug}=await params;
  const result=await load(kind,slug);
  if (result.data) return <>
    <AdventureDetail item={result.data}/>
    {!result.data.guides?.length&&<AdventureHub relatedTo={result.data.id} title="Articole asociate"/>}
  </>;
  if (result.missing) notFound();
  return <AdventureUnavailable/>;
}
