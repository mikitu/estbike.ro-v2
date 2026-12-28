import type { Metadata } from "next";
import { AdventureDiscovery } from "../../../components/adventure/adventure-discovery";
import type { DiscoverySearchParams } from "../../../components/adventure/discovery-query";

const title = "Trasee & experiențe cu bicicleta";
export const metadata: Metadata = { title };

export default async function VeloDiscoveryPage({ searchParams }: { searchParams: Promise<DiscoverySearchParams> }) {
  return <AdventureDiscovery universe="velo" universeLabel="Universul Biciclete" title={title} raw={await searchParams} />;
}
