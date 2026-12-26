import type { Metadata } from "next";
import { AdventureBrowse } from "../../../components/adventure/hub";

export const metadata:Metadata={title:"Trasee & experiențe | Adventure Hub"};
export default async function ExplorePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  return <AdventureBrowse raw={await searchParams}/>;
}
