import { UniverseLanding } from "../../components/universe-landing";
import { atvLanding, universeMetadata } from "../../lib/universe-landing";

export const metadata = universeMetadata(atvLanding);

export default function AtvSsvPage() {
  return <UniverseLanding content={atvLanding} />;
}
