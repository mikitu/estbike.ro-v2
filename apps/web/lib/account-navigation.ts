import { Bike, CalendarDays, ClipboardList, Gift, Heart, Layers, LayoutDashboard, Route, Settings, ShoppingBag, Trophy } from "lucide-react";
import { clubHref } from "./club/navigation";
import { savedKitsPath } from "./kit/config";
import { garageHref } from "./garage/navigation";
import { garagePath } from "./service/config";
import { shopAccount } from "./home";

export const accountPath = "/cont";
export const accountLogin = shopAccount;
export const accountRegistration = new URL("../create/", shopAccount).href;
export const demoGarageProfile = { firstName: "Andrei", label: "Profil demonstrativ" } as const;

export const accountLinks = {
  dashboard: { label: "Dashboard", href: accountPath, Icon: LayoutDashboard },
  garage: { label: "My Garage", href: garagePath, Icon: Bike },
  vehicles: { label: "Vehiculele mele", href: garageHref("vehicule"), Icon: Bike },
  appointments: { label: "Programări service", href: garageHref("programari"), Icon: CalendarDays },
  history: { label: "Istoric întreținere", href: garageHref("istoric-service"), Icon: ClipboardList },
  orders: { label: "Comenzile mele", href: accountPath+"/comenzi", Icon: ShoppingBag },
  kits: { label: "Kit-urile mele", href: savedKitsPath, Icon: Layers },
  favorites: { label: "Favorite", href: "/favorite", Icon: Heart },
  offers: { label: "Oferte personalizate", href: garageHref("oferte"), Icon: Gift },
  club: { label: "Adventure Club", href: clubHref(), Icon: Trophy, note: "Pagina publică" },
  membership: { label: "Membership Adventure Club", href: clubHref("membership"), Icon: Trophy },
  rewards: { label: "Puncte și recompense", href: clubHref("rewards"), Icon: Gift },
  events: { label: "Evenimentele mele", href: clubHref("evenimente"), Icon: CalendarDays, note: "În pregătire" },
  routes: { label: "Trasee salvate", href: "/adventure-map", Icon: Route, note: "În pregătire" },
  settings: { label: "Setări cont", href: accountLogin, Icon: Settings, note: "Pe estbike.ro" },
} as const;
export type AccountLinkKey = keyof typeof accountLinks;

export const accountQuickLinks = [
  "dashboard", "vehicles", "appointments", "history", "orders", "kits", "favorites", "offers", "events", "routes",
] as const satisfies readonly AccountLinkKey[];

export const accountFeatures = [
  { key: "garage", title: "My Garage", summary: "Vehiculele mele, service, întreținere și documente.", photo: "account/account-menu-garage.webp", position: "center 62%" },
  { key: "orders", title: "Shopping", summary: "Comenzile mele, facturi, retururi, favorite și kit-uri.", photo: "account/account-menu-shopping.webp", position: "center 54%" },
  { key: "club", title: "Adventure Club", summary: "Puncte, recompense, evenimente, realizări și comunitate.", photo: "account/account-menu-club.webp", position: "center 54%" },
  { key: "settings", title: "Setări cont", summary: "Date personale, adrese, preferințe, notificări și securitate.", photo: "account/account-menu-settings.webp", position: "center 55%" },
] as const;

export function accountCurrent(pathname:string, key:AccountLinkKey):"page"|"location"|undefined {
  if(key==="club"&&pathname==="/descopera/adventure-club")return "page";
  if(key==="routes"&&pathname==="/descopera/adventure-map")return "page";
  const {href}=accountLinks[key];
  if(pathname===href)return "page";
  if(key!=="dashboard"&&href.startsWith("/")&&pathname.startsWith(href+"/"))return "location";
  return undefined;
}

export function trackAccount(action:string, destination?:AccountLinkKey){
  window.dispatchEvent(new CustomEvent("estbike:account",{detail:{action,destination}}));
}
