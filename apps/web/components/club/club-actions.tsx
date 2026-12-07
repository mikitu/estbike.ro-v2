"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { clubProgramme, ledger, pointsBalance } from "../../lib/club/data";
import { clubHref, trackClub } from "../../lib/club/navigation";
import { useClub } from "../../lib/club/store";
import { membershipBenefits } from "../../lib/club/content";

export function ClubJoinAction({summary=false,source}:{summary?:boolean;source?:string}){
  const {membership}=useClub();
  const active=membership?.status==="active";
  const title=active?(summary?"Vezi beneficiile mele":"Vezi contul meu Adventure Club")
    :summary?"Înscrie-te acum":source==="my-garage"?"Activează membership-ul":clubProgramme.freeActivation?"Devino membru gratuit":"Devino membru";
  return <Link className="club-button club-primary" href={clubHref(active?"membership":"inscriere")} onClick={()=>trackClub("membership-cta",source)}>{title}<ArrowRight aria-hidden="true" /></Link>;
}

export function ClubActivationPanel(){
  const state=useClub();
  const active=state.membership?.status==="active";
  return <aside className="club-activation">
    <h2>{active?"Membership Adventure Club":<>Devino membru<br />Adventure Club</>}</h2>
    {active?<div className="club-member-balance"><span>Membership demonstrativ activ</span><strong>{pointsBalance(ledger(state))} puncte disponibile</strong></div>:
      <ul>{["Creează-ți contul EST BIKE.","Activează membership-ul.","Începe să acumulezi puncte.","Bucură-te de beneficiile disponibile."].map(step=><li key={step}>{step}</li>)}</ul>}
    <ClubJoinAction summary />
  </aside>;
}

export function ClubBenefitLink({index,children}:{index:number;children:React.ReactNode}){
  const {membership}=useClub();
  const benefit=membershipBenefits[index];
  return <Link href={membership?.status==="active"?benefit.member:benefit.guest} className="club-image-benefit" onClick={()=>trackClub("benefit",benefit.title)}>{children}</Link>;
}


export function ClubViewEvent({subject}:{subject:string}){
  useEffect(()=>trackClub("view",subject),[subject]);
  return null;
}
