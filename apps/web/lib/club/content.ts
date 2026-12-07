import { CalendarDays, Coins, Diamond, Gift, MapPinned, Medal, Tags, Trophy, UsersRound } from "lucide-react";
import type { UniverseId } from "../adventure";
import { clubHref } from "./navigation";

export const valuePropositions=[
  {Icon:UsersRound,title:"Comunitate autentică",description:"Pasionați de moto, ciclism, ATV, snow și marine."},
  {Icon:CalendarDays,title:"Evenimente și ture",description:"Descoperă experiențe și ture organizate."},
  {Icon:Trophy,title:"Puncte și recompense",description:"Fii activ, adună puncte și deblochează beneficii."},
  {Icon:Diamond,title:"Oferte exclusive",description:"Explorează exemple de beneficii dedicate membrilor."},
] as const;

export const membershipBenefits=[
  {Icon:CalendarDays,title:"Experiențe și evenimente",photo:"disciplines/moto-touring.webp",guest:"/evenimente",member:clubHref("evenimente")},
  {Icon:Coins,title:"Puncte de fidelitate",photo:"routes/snow-rodnei.webp",guest:"#cum-functioneaza",member:clubHref("puncte")},
  {Icon:Gift,title:"Recompense și beneficii",photo:"club/club-gift.webp",guest:"#recompense",member:clubHref("rewards")},
  {Icon:Medal,title:"Insigne și realizări",photo:"community/adventure-club-banner.webp",guest:clubHref("realizari"),member:clubHref("realizari")},
  {Icon:MapPinned,title:"Trasee salvate",photo:"account/account-menu-settings.webp",guest:"/adventure-map",member:"/adventure-map"},
  {Icon:Tags,title:"Oferte personalizate",photo:"routes/velo-piatra-craiului.webp",guest:clubHref("oferte"),member:clubHref("oferte")},
] as const;

export const rewardExamples=[
  {title:"Reduceri la echipamente",description:"Exemplu de beneficiu pentru membri.",photo:"categories/imbracaminte-hd.webp"},
  {title:"Acces prioritar la evenimente",description:"Ture și experiențe organizate.",photo:"routes/velo-piatra-craiului.webp",Icon:CalendarDays},
  {title:"Recompense speciale",description:"Experiențe și beneficii exclusive.",photo:"club/club-gift.webp"},
] as const;

export const communityGallery=[
  {universe:"moto",photo:"hero/moto-apus.webp",title:"Motociclist pe un traseu montan la apus"},
  {universe:"velo",photo:"disciplines/velo-mtb.webp",title:"Ciclist pe un traseu montan"},
  {universe:"snow",photo:"disciplines/snow-snowmobile.webp",title:"Snowmobil pe zăpadă în decor alpin"},
  {universe:"marine",photo:"disciplines/marine-boats.webp",title:"Ambarcațiune pe apă albastră"},
  {universe:"atv-ssv",photo:"disciplines/atv-recreational.webp",title:"ATV pe un traseu forestier"},
] as const satisfies readonly {universe:UniverseId;photo:string;title:string}[];

export const closingPillars=[
  {Icon:UsersRound,title:"Comunitate",description:"Cinci universuri de aventură"},
  {Icon:CalendarDays,title:"Experiențe",description:"Evenimente și ture"},
  {Icon:MapPinned,title:"Explorare",description:"Trasee și destinații"},
  {Icon:Trophy,title:"Beneficii",description:"Puncte și recompense"},
] as const;
