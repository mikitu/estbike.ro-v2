import { Suspense } from "react";
import { Adventure365 } from "../components/adventure-365";
import { AdventurePicks } from "../components/adventure-picks";
import { AdventureHub } from "../components/editorial";
import { AdventureUniverses, Hero } from "../components/hero";
import { EquipmentCategories } from "../components/equipment";
import { PlatformFeatures, RideTogether } from "../components/community";
import { FeaturedVehicles } from "../components/vehicles/showroom";
import { NeaGica } from "../components/nea-gica/nea-gica";
import { StoreLocations } from "../components/stores";
import { loadDailyTips, neaGicaArchive, presentDailyTip } from "../lib/nea-gica";

async function HomeDailyTip() {
  const tip = (await loadDailyTips(1, 0, "today"))?.items[0];
  return <NeaGica tip={tip && presentDailyTip(tip)} archiveHref={neaGicaArchive} />;
}

export default function Home() {
  return (
    <main id="continut">
      <Hero />
      <Suspense fallback={null}><HomeDailyTip /></Suspense>
      <AdventureUniverses />
      <FeaturedVehicles />
      <EquipmentCategories />
      <AdventurePicks />
      <Adventure365 />
      <AdventureHub featured />
      <RideTogether />
      <PlatformFeatures />
      <StoreLocations />
    </main>
  );
}
