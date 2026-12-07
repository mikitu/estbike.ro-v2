export const clubPath="/adventure-club";
export const clubSections={
  inscriere:"Activare Adventure Club",
  membership:"Membership",
  rewards:"Puncte și recompense",
  puncte:"Istoric puncte",
  realizari:"Insigne și realizări",
  evenimente:"Evenimentele mele",
  comunitate:"Comunitatea noastră",
  oferte:"Oferte pentru membri",
} as const;
export type ClubSection=keyof typeof clubSections;
export function clubHref(section?:ClubSection){return section?clubPath+"/"+section:clubPath;}

export function trackClub(action:string,subject?:string){
  window.dispatchEvent(new CustomEvent("estbike:club",{detail:{action,subject}}));
}
