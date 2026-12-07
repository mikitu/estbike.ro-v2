import { Adventure365 } from "../components/adventure-365";
import { AdventurePicks } from "../components/adventure-picks";
import { AdventureHub } from "../components/editorial";
import { AdventureUniverses, Hero } from "../components/hero";
import { EquipmentCategories } from "../components/equipment";
import { PlatformFeatures, RideTogether } from "../components/community";
import { FeaturedVehicles } from "../components/vehicles/showroom";
import { StoreLocations } from "../components/stores";

export default function Home() {
  return (
    <main id="continut">
      <Hero />
      <AdventureUniverses />
      <FeaturedVehicles />
      <EquipmentCategories />
      <AdventurePicks />
      <Adventure365 />
      <AdventureHub />
      <RideTogether />
      <PlatformFeatures />
      <StoreLocations />
    </main>
  );
}
