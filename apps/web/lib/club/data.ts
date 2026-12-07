import type { UniverseId } from "../adventure";

export const clubProgramme={
  demonstration:true,
  freeActivation:true,
  termsVersion:"demo-1",
  defaultTier:"standard",
} as const;

export type Membership={
  status:"active"|"inactive"|"suspended";
  tierId:string;
  activatedAt:string;
  termsVersion:string;
  termsAcceptedAt:string;
  preferences:{events:boolean;promotions:boolean};
  isDemo:true;
};

export type LoyaltyRule={
  id:string;
  source:"order"|"service"|"event"|"community"|"achievement"|"campaign";
  active:boolean;
  points:number;
  universes?:readonly UniverseId[];
  tierIds?:readonly string[];
};

export const earningRules:readonly LoyaltyRule[]=[
  {id:"eligible-order",source:"order",active:false,points:0},
  {id:"eligible-service",source:"service",active:false,points:0},
  {id:"verified-attendance",source:"event",active:false,points:0},
  {id:"approved-community",source:"community",active:false,points:0},
  {id:"verified-achievement",source:"achievement",active:false,points:0},
];

export type LoyaltyTransaction={
  id:string;
  source:"demo-scenario"|LoyaltyRule["source"]|"reward";
  sourceId:string;
  ruleId?:string;
  type:"credit"|"debit"|"adjustment";
  status:"pending"|"confirmed"|"redeemed"|"reversed"|"expired"|"adjusted";
  points:number;
  title:string;
  createdAt:string;
  confirmedAt?:string;
  expiresAt?:string;
  reversalOf?:string;
  isDemo:true;
};

type Reward={
  id:string;
  title:string;
  description:string;
  image:string;
  type:"equipment"|"event"|"gift"|"service";
  points:number;
  limits:number;
  available:boolean;
  terms:string;
  startsAt?:string;
  endsAt?:string;
  eligibleTiers?:readonly string[];
};

export const rewards:readonly Reward[]=[
  {id:"equipment",title:"Beneficii la echipamente",description:"Un exemplu de avantaj pentru echiparea următoarei aventuri.",image:"categories/imbracaminte-hd.webp",type:"equipment",points:180,limits:1,available:true,terms:"Simulare de revendicare. Prețurile din magazin rămân cele afișate în catalog."},
  {id:"event",title:"Acces prioritar la evenimente",description:"Un exemplu de beneficiu pentru ture și experiențe organizate.",image:"routes/velo-piatra-craiului.webp",type:"event",points:300,limits:1,available:true,terms:"Simulare de beneficiu. Participarea la evenimente depinde de regulile și disponibilitatea fiecăruia."},
  {id:"gift",title:"Recompense speciale",description:"Un exemplu de recompensă din catalogul Adventure Club.",image:"club/club-gift.webp",type:"gift",points:480,limits:1,available:true,terms:"Simulare fără valoare comercială. Disponibilitatea premiilor reale se confirmă separat."},
  {id:"service",title:"Beneficiu demonstrativ de service",description:"Exemplu de campanie încheiată.",image:"hero/service-hero.webp",type:"service",points:220,limits:1,available:true,endsAt:"2020-01-01T00:00:00.000Z",terms:"Campanie demonstrativă expirată."},
];

export type Redemption={rewardId:string;createdAt:string;isDemo:true};
export type ClubState={membership:Membership|null;redemptions:readonly Redemption[]};
export const emptyClubState:ClubState={membership:null,redemptions:[]};

export const achievements=[
  {id:"first-adventure",title:"Prima aventură",description:"Participă la o experiență cu prezență confirmată.",source:"verified-event",required:1},
  {id:"explorer",title:"Explorator",description:"Participă la experiențe confirmate în două universuri.",source:"verified-universes",required:2},
  {id:"community-rider",title:"Community Rider",description:"Contribuie la o inițiativă aprobată a comunității.",source:"approved-community",required:1},
] as const;

export function ledger(state:ClubState):LoyaltyTransaction[]{
  if(!state.membership)return [];
  const createdAt=state.membership.activatedAt;
  const seed:LoyaltyTransaction[]=[
    {id:"preview-credit",source:"demo-scenario",sourceId:"initial-example",type:"credit",status:"confirmed",points:420,title:"Sold de test pentru explorarea recompenselor",createdAt,confirmedAt:createdAt,isDemo:true},
    {id:"preview-pending",source:"demo-scenario",sourceId:"pending-example",type:"credit",status:"pending",points:100,title:"Exemplu de puncte în așteptare",createdAt,isDemo:true},
  ];
  return [...seed,...state.redemptions.flatMap(({rewardId,createdAt})=>{
    const reward=rewards.find(item=>item.id===rewardId);
    return reward?[{id:"preview-reward-"+reward.id,source:"reward" as const,sourceId:reward.id,type:"debit" as const,status:"redeemed" as const,points:-reward.points,title:reward.title,createdAt,isDemo:true as const}]:[];
  })];
}

export function pointsBalance(transactions:readonly LoyaltyTransaction[], now=Date.now()){
  return transactions.filter(item=>
    (item.status==="confirmed"||item.status==="redeemed"||item.status==="adjusted")&&(!item.expiresAt||Date.parse(item.expiresAt)>now),
  ).reduce((sum,item)=>sum+item.points,0);
}

export function rewardAvailability(state:ClubState,reward:Reward,now=Date.now()){
  if(state.membership?.status!=="active")return {allowed:false,label:"Activează membership-ul"};
  if(state.redemptions.filter(item=>item.rewardId===reward.id).length>=reward.limits)return {allowed:false,label:"Deja revendicată"};
  if(reward.endsAt&&Date.parse(reward.endsAt)<=now)return {allowed:false,label:"Expirată"};
  if(!reward.available||reward.startsAt&&Date.parse(reward.startsAt)>now)return {allowed:false,label:"Indisponibilă"};
  if(reward.eligibleTiers&&!reward.eligibleTiers.includes(state.membership.tierId))return {allowed:false,label:"Membership neeligibil"};
  if(pointsBalance(ledger(state),now)<reward.points)return {allowed:false,label:"Puncte insuficiente"};
  return {allowed:true,label:"Disponibilă"};
}
