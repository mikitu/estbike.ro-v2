import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "../../../../../packages/api-client";
import "../../../../web/app/globals.css";
import "../../../../web/components/editorial/preview-fonts.css";
import { DestinationDetail } from "../../../../web/components/adventure/destination-detail";
import { DestinationSubscription } from "../../../../web/components/adventure/destination-subscription";
import { destinationDetails } from "../../../../web/lib/adventure-destination";
import { shop } from "../../../../web/lib/home";
import { requireSession } from "../../../lib/session";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Previzualizare destinație",robots:{index:false,follow:false}};

export default async function DestinationPreviewPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const {api}=await requireSession();
  const item=await api.get("/v1/staff/adventure/destinations/{id}/preview",{params:{id}}).catch(error=>{
    if (error instanceof ApiError&&[400,403,404].includes(error.status)) notFound();
    throw error;
  });
  const mediaOrigin=process.env.KM0_EDITORIAL_WEB_ORIGIN??process.env.ESTBIKE_SITE_BASE_URL
    ??(process.env.NODE_ENV==="development"?"http://127.0.0.1:3002":undefined);
  const articles=item.guides.map(guide=>({...guide,hero:guide.hero?{...guide.hero,
    href:mediaOrigin?new URL(guide.hero.href,mediaOrigin).href:guide.hero.href,
  }:null}));
  return <DestinationDetail item={item} mediaOrigin={mediaOrigin} articles={articles} preview
    subscription={destinationDetails(item).notificationEnabled&&<DestinationSubscription slug={item.slug} title={item.title}
      privacyHref={shop+"/politica-de-confidentialitate-gdpr"} captchaKey="" preview/>}/>;
}
