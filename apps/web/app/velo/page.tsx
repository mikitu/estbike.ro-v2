import { UniverseLanding } from "../../components/universe-landing";
import { UniverseManufacturers } from "../../components/vehicles/universe-manufacturers";
import { veloLanding, universeMetadata } from "../../lib/universe-landing";

export const metadata = universeMetadata(veloLanding);

export default function VeloPage() {
  return <UniverseLanding content={veloLanding} beforeDisciplines={<UniverseManufacturers universe="velo" />} />;
}
