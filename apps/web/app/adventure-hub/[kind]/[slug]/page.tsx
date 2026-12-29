import { loadExperience } from "../../../../lib/adventure-experience-preview";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DestinationDetail } from "../../../../components/adventure/destination-detail";
import { DestinationSubscription } from "../../../../components/adventure/destination-subscription";
import { destinationDiscoveryBack } from "../../../../lib/destination-discovery";
import { destinationDetails } from "../../../../lib/adventure-destination";
import { loadDestination } from "../../../../lib/adventure-destination-preview";
import { loadArticles } from "../../../../lib/editorial/api";
import { shop } from "../../../../lib/home";
import { AdventureHub } from "../../../../components/editorial";
import { AdventureDetail, AdventureUnavailable } from "../../../../components/adventure/hub";
import { adventurePaths, adventureRead, detailHref } from "../../../../lib/adventure-hub";

type Props={params:Promise<{kind:string;slug:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
const load=cache(async (segment:string,slug:string)=>{
  const kind=(Object.keys(adventurePaths) as (keyof typeof adventurePaths)[]).find(key=>adventurePaths[key]===segment);
  if (!kind) notFound();
  return kind==="experience"?loadExperience(slug):kind === "destination" ? loadDestination(slug) : adventureRead(client=>client.detail(kind,slug));
});
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {kind,slug}=await params;
  const result=await load(kind,slug);
  const item=result.data;
  return item?{title:item.seoTitle??item.title,description:item.seoDescription??item.summary,
    alternates:{canonical:detailHref(item.kind,item.slug)},robots:item.isDemo||("draft" in result&&result.draft)?{index:false,follow:false}:undefined}:{title:"Adventure Hub"};
}
export default async function DetailPage({params,searchParams}:Props) {
  const {kind,slug}=await params;
  const result=await load(kind,slug);
  const item = result.data;
  if (item?.kind === "destination" && !item.isDemo) {
    const published = await loadArticles({ relatedTo: item.id, limit: 6, sort: "featured" });
    const articles = [...(item.guides ?? [])];
    for (const article of published?.items ?? []) {
      if (!articles.some(entry => entry.id === article.id)) articles.push({
        id: article.id, slug: article.slug, title: article.title, summary: article.summary ?? "",
        hero: article.hero ?? null, minutes: article.minutes,
      });
    }
    const preview = "draft" in result && result.draft;
    const captchaKey = process.env.RECAPTCHA_SITE_KEY ?? process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
    return <DestinationDetail item={item} articles={articles} preview={preview}
      browseContextHref={destinationDiscoveryBack((await searchParams).lista)}
      subscription={destinationDetails(item).notificationEnabled && <DestinationSubscription
        slug={item.slug} title={item.title} captchaKey={captchaKey} preview={preview}
        privacyHref={shop + "/politica-de-confidentialitate-gdpr"}/>}/>;
  }
  if (result.data) return <>
    <AdventureDetail item={result.data}/>
    {!result.data.guides?.length&&<AdventureHub relatedTo={result.data.id} title="Articole asociate"/>}
  </>;
  if (result.missing) notFound();
  return <AdventureUnavailable/>;
}
