import type { Metadata } from "next";
import { AdventureLanding } from "../../components/adventure/hub";
import { universes } from "../../lib/adventure";

export const metadata: Metadata = {
  title:"Adventure Hub — Destinații, trasee și experiențe",
  description:"Descoperă destinații, trasee documentate și experiențe organizate în cele cinci universuri EST BIKE.",
  alternates:{canonical:"/adventure-hub"},
};
export default async function AdventureHubPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const query=await searchParams;
  return <AdventureLanding universe={universes.find(item=>item.slug===query.universe)?.slug}/>;
}
