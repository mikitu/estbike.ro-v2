import type { UniverseId } from "../adventure";
import { activities, kitHref } from "./config";

type KitPhoto = { src: string; alt: string; width: number; height: number; fit?: "contain" };
type KitActivity = { [U in keyof typeof activities]: `${U}/${typeof activities[U][number][0]}` }[keyof typeof activities];

const photos: Partial<Record<KitActivity, KitPhoto>> = {
  "velo/mtb": { src: "/assets/adventure/velo/mtb-kit-illustration.webp", alt: "", width: 1000, height: 667 },
  "velo/gravel": {
    src: "/assets/adventure/velo/gravel-kit-illustration.webp",
    alt: "Cască, geantă de cadru, bidon, cameră de rezervă, leviere și pompă pentru gravel",
    width: 1200, height: 400, fit: "contain",
  },
  "velo/road": {
    src: "/assets/adventure/velo/road-kit-illustration.webp",
    alt: "Cască de șosea, strat antivânt, bidon, trusă pentru pană și lumină de bicicletă",
    width: 1200, height: 309, fit: "contain",
  },
  "velo/touring": {
    src: "/assets/adventure/velo/touring-kit-illustration.webp",
    alt: "Cască, strat antivânt, geantă de portbagaj, bidon, pompă, trusă de pană și lumină pentru cicloturism",
    width: 1200, height: 330, fit: "contain",
  },
};

const normalize = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase("ro");

export function resolveRouteKit<U extends UniverseId>(universe: U, discipline: string) {
  const name = normalize(discipline);
  const match = activities[universe].find(([id, label]) => name === id || name === normalize(label));
  if (!match) return undefined;
  const [activity, label] = match;
  return {
    label,
    href: kitHref({ univers: universe, activitate: activity, sursa: "adventure_hub" }),
    photo: photos[`${universe}/${activity}` as KitActivity],
  };
}
