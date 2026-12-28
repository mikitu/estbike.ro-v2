import type { Metadata } from "next";
import { DestinationIndex } from "../../../components/adventure/destination-index";
import { notFound } from "next/navigation";
import { AdventureBrowse } from "../../../components/adventure/hub";
import { adventurePaths } from "../../../lib/adventure-hub";

type Props = {
  params:Promise<{kind:string}>;
  searchParams:Promise<Record<string,string|string[]|undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return (await params).kind === "destinatii"
    ? { title: "Descoperă destinații", alternates: { canonical: "/adventure-hub/destinatii" } }
    : { title: "Trasee & experiențe | Adventure Hub" };
}

export default async function AdventureRegistry({params,searchParams}:Props) {
  const segment=(await params).kind;
  const kind=(["destination","route","experience"] as const).find(kind=>adventurePaths[kind]===segment);
  if (!kind) notFound();
  if (kind === "destination") return <DestinationIndex raw={await searchParams}/>;
  return <AdventureBrowse raw={{...await searchParams,kind}}/>;
}
