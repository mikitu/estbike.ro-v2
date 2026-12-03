import { UniverseLanding } from "../../components/universe-landing";
import { veloLanding, universeMetadata } from "../../lib/universe-landing";

export const metadata = universeMetadata(veloLanding);

export default function VeloPage() {
  return <UniverseLanding content={veloLanding} />;
}
