import { UniverseLanding } from "../../components/universe-landing";
import { motoLanding, universeMetadata } from "../../lib/universe-landing";

export const metadata = universeMetadata(motoLanding);

export default function MotoPage() {
  return <UniverseLanding content={motoLanding} />;
}
