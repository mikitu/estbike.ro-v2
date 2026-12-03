import { UniverseLanding } from "../../components/universe-landing";
import { snowLanding, universeMetadata } from "../../lib/universe-landing";

export const metadata = universeMetadata(snowLanding);

export default function SnowPage() {
  return <UniverseLanding content={snowLanding} />;
}
