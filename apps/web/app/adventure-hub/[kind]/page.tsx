import { notFound } from "next/navigation";
import { AdventureBrowse } from "../../../components/adventure/hub";
import { adventurePaths } from "../../../lib/adventure-hub";

type Props = {
  params:Promise<{kind:string}>;
  searchParams:Promise<Record<string,string|string[]|undefined>>;
};

export default async function AdventureRegistry({params,searchParams}:Props) {
  const segment=(await params).kind;
  const kind=(["destination","route","experience"] as const).find(kind=>adventurePaths[kind]===segment);
  if (!kind) notFound();
  return <AdventureBrowse raw={{...await searchParams,kind}}/>;
}
