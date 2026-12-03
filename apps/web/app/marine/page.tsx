import { UniverseLanding } from "../../components/universe-landing";
import { marineLanding, universeMetadata } from "../../lib/universe-landing";

export const metadata = universeMetadata(marineLanding);

export default function MarinePage() {
  return <UniverseLanding content={marineLanding} />;
}
