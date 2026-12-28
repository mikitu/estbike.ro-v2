import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { destinationIndexHref, destinationMapHref, destinationState } from "../../../lib/destination-discovery";
import { AdventureBrowse } from "../../../components/adventure/hub";
import { discoveryHref, discoveryState } from "../../../components/adventure/discovery-query";

export const metadata:Metadata={title:"Trasee & experiențe | Adventure Hub"};
export default async function ExplorePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const raw = await searchParams;
  if (raw.kind === "destination") {
    const state = destinationState(raw);
    redirect(raw.view === "map" ? destinationMapHref(state, state.page) : destinationIndexHref(state));
  }
  if (raw.universe === "velo" && (!raw.kind || raw.kind === "route" || raw.kind === "experience")
    && (!raw.view || raw.view === "cards") && !raw.activity && !raw.limit && !raw.page && raw.sort !== "title") {
    const sort = raw.sort === "updated" ? "recent" : raw.sort;
    redirect(discoveryHref("velo", discoveryState({ ...raw, sort }).state));
  }
  return <AdventureBrowse raw={raw}/>;
}
