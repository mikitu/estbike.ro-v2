import { Bell, Bike, CalendarDays, ClipboardList, FileText, Gift, Heart, Layers, LayoutDashboard, Route, Settings, ShieldCheck, ShoppingBag, Trophy } from "lucide-react";
import { clubHref } from "./club/navigation";
import { savedKitsPath } from "./kit/config";
import { garageHref } from "./garage/navigation";
import { garagePath } from "./service/config";

export const accountPath = "/cont";
export const accountLogin = accountPath + "/acces";

export const accountLinks = {
  dashboard: { label: "Prezentare generală", href: accountPath, Icon: LayoutDashboard },
  garage: { label: "My Garage", href: garagePath, Icon: Bike },
  vehicles: { label: "Vehiculele mele", href: garageHref("vehicule"), Icon: Bike },
  appointments: { label: "Programări service", href: garageHref("programari"), Icon: CalendarDays },
  maintenance: { label: "Mentenanță și alerte", href: garageHref("mentenanta"), Icon: Bell },
  documents: { label: "Documente", href: garageHref("documente"), Icon: FileText },
  compatibility: { label: "Compatibilitate", href: garageHref("compatibilitate"), Icon: ShieldCheck },
  history: { label: "Istoric întreținere", href: garageHref("istoric-service"), Icon: ClipboardList },
  orders: { label: "Comenzile mele", href: accountPath+"/comenzi", Icon: ShoppingBag },
  kits: { label: "Kit-urile mele", href: savedKitsPath, Icon: Layers },
  favorites: { label: "Favorite", href: "/favorite", Icon: Heart },
  offers: { label: "Oferte personalizate", href: garageHref("oferte"), Icon: Gift },
  club: { label: "Adventure Club", href: clubHref(), Icon: Trophy, note: "Pagina publică" },
  membership: { label: "Membership", href: clubHref("membership"), Icon: Trophy },
  rewards: { label: "Puncte și recompense", href: clubHref("rewards"), Icon: Gift },
  events: { label: "Evenimentele mele", href: clubHref("evenimente"), Icon: CalendarDays, note: "În pregătire" },
  routes: { label: "Trasee salvate", href: "/adventure-map", Icon: Route, note: "În pregătire" },
  settings: { label: "Setări cont", href: accountPath + "/setari", Icon: Settings },
} as const;
export type AccountLinkKey = keyof typeof accountLinks;

export const accountQuickLinks = [
  "dashboard", "vehicles", "appointments", "history", "orders", "kits", "favorites", "offers", "events", "routes",
] as const satisfies readonly AccountLinkKey[];

export const accountFeatures = [
  { key: "garage", title: "My Garage", summary: "Vehiculele mele, service, întreținere și documente.", photo: "account/account-menu-garage.webp", position: "center 62%" },
  { key: "orders", title: "Shopping", summary: "Comenzi, favorite și kituri salvate.", photo: "account/account-menu-shopping.webp", position: "center 54%" },
  { key: "club", title: "Adventure Club", summary: "Puncte, recompense, evenimente, realizări și comunitate.", photo: "account/account-menu-club.webp", position: "center 54%" },
  { key: "settings", title: "Setări cont", summary: "Adresa de e-mail și sesiunea ta.", photo: "account/account-menu-settings.webp", position: "center 55%" },
] as const;

export function accountCurrent(pathname:string, key:AccountLinkKey):"page"|"location"|undefined {
  if (key === "favorites" && pathname === "/vehicule/favorite") return "location";
  if(key==="club"&&pathname==="/descopera/adventure-club")return "page";
  if(key==="routes"&&pathname==="/descopera/adventure-map")return "page";
  const {href}=accountLinks[key];
  if(pathname===href)return "page";
  if(key!=="dashboard"&&key!=="garage"&&href.startsWith("/")&&pathname.startsWith(href+"/"))return "location";
  return undefined;
}

export function trackAccount(action:string, destination?:AccountLinkKey){
  window.dispatchEvent(new CustomEvent("estbike:account",{detail:{action,destination}}));
}
