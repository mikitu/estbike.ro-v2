import { GarageDashboard } from "../../components/garage/dashboard";
import { garageCurated, garageParts } from "../../lib/garage/products";
import { universes } from "../../lib/adventure";

export default function GaragePage() {
  const curated = garageCurated();
  const parts = garageParts().filter(item => !curated.some(product => product.id === item.id));
  return <GarageDashboard curated={curated} fallback={universes.flatMap(({ slug }) => parts.filter(item => item.universeIds.includes(slug)).slice(0, 5))} />;
}
