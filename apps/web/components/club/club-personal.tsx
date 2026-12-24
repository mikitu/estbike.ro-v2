"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, Medal } from "lucide-react";
import { useRouter } from "next/navigation";
import { accountLogin } from "../../lib/account-navigation";
import { achievements, clubProgramme, ledger, pointsBalance, rewardAvailability, rewards } from "../../lib/club/data";
import { clubHref, clubSections, trackClub, type ClubSection } from "../../lib/club/navigation";
import { activateDemoClub, deactivateDemoClub, redeemDemoReward, updateDemoClub, useClub } from "../../lib/club/store";
import { ModalFrame } from "../modal-frame";
import { Photo } from "../visuals";
import { shop } from "../../lib/home";
import { ClubJoinAction, ClubViewEvent } from "./club-actions";

const dateFormat=new Intl.DateTimeFormat("ro-RO",{dateStyle:"medium",timeZone:"Europe/Bucharest"});
const personalTabs=["membership","rewards","puncte","realizari","evenimente","oferte"] as const;
const formatDate=(date:string)=>dateFormat.format(new Date(date));

function ClubTabs({active}:{active:ClubSection}){
  return <nav className="club-personal-tabs" aria-label="Secțiuni Adventure Club">
    {personalTabs.map(section=><Link key={section} href={clubHref(section)} aria-current={active===section?"page":undefined} onClick={()=>trackClub("personal-section",section)}>{clubSections[section]}</Link>)}
  </nav>;
}

function PreferenceFields({events=false,promotions=false}:{events?:boolean;promotions?:boolean}){
  return <fieldset className="club-consent">
    <legend>Preferințe opționale pentru simulare</legend>
    <label><input name="events" type="checkbox" defaultChecked={events} />Notificări despre evenimente</label>
    <label><input name="promotions" type="checkbox" defaultChecked={promotions} />Comunicări promoționale</label>
  </fieldset>;
}

function readPreferences(form:HTMLFormElement){
  const data=new FormData(form);
  return {events:data.has("events"),promotions:data.has("promotions")};
}

export function ClubMembershipActivation(){
  const router=useRouter();
  const {membership}=useClub();
  const [message,setMessage]=useState("");
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    if(!data.has("terms")){
      setMessage("Acceptă termenii demonstrației pentru a continua.");
      const terms=event.currentTarget.elements.namedItem("terms");
      if(terms instanceof HTMLInputElement)terms.focus();
      return;
    }
    if(activateDemoClub(readPreferences(event.currentTarget))){
      trackClub("activate-demo");
      router.push(clubHref("membership"));
    }else setMessage("Activarea demonstrativă nu este disponibilă în acest browser.");
  }
  if(membership?.status==="active")return <section className="site-panel personal-panel">
    <h2>Membership demonstrativ activ</h2><p>Poți explora istoricul punctelor, recompensele și realizările.</p><ClubJoinAction />
  </section>;
  return <>
    <section className="site-panel personal-panel">
      <h2>Contul EST BIKE</h2>
      <p>Folosește contul tău din magazin pentru datele personale și activitatea comercială. Membership-ul de mai jos este o simulare păstrată în acest browser.</p>
      <div className="personal-actions"><Link className="site-action site-action-primary" href={accountLogin}>Intră sau creează un cont</Link></div>
    </section>
    <form className="site-panel personal-panel club-activation-form" noValidate onSubmit={submit}>
      <ClubViewEvent subject="inscriere" />
      <h2>Activează membership-ul demonstrativ</h2>
      <p>Simularea este gratuită. Punctele și recompensele sunt disponibile doar în acest exemplu de utilizare.</p>
      <details><summary>Condițiile demonstrației · {clubProgramme.termsVersion}</summary><p>Activarea salvează în browser data și versiunea acceptată, preferințele bifate și revendicările demonstrative. Poți dezactiva simularea din secțiunea Membership.</p><a className="club-return" href={shop+"/politica-de-confidentialitate-gdpr"}>Politica de confidențialitate EST BIKE</a></details>
      <label><input name="terms" type="checkbox" required />Accept condițiile demonstrației.</label>
      <PreferenceFields events={membership?.preferences.events} promotions={membership?.preferences.promotions} />
      <button type="submit" className="club-button club-primary">Activează simularea <ArrowRight aria-hidden="true" /></button>
      {message&&<p role="alert">{message}</p>}
    </form>
  </>;
}

function MembershipOverview(){
  const state=useClub();
  const member=state.membership;
  const [message,setMessage]=useState("");
  const [confirm,setConfirm]=useState(false);
  if(!member||member.status!=="active")return <section className="site-panel personal-panel"><h2>Explorează membership-ul</h2>
    <p>Activează demonstrația pentru a vedea punctele de test și beneficiile disponibile.</p><ClubJoinAction />
  </section>;
  return <>
    <section className="site-panel personal-panel">
      <h2>Membership demonstrativ activ</h2>
      <p>Activat la {formatDate(member.activatedAt)} · {pointsBalance(ledger(state))} puncte disponibile · {state.redemptions.length} recompense revendicate</p>
      <div className="club-actions"><Link className="club-button club-primary" href={clubHref("rewards")}>Vezi recompensele</Link>
        <Link className="club-button club-outline" href={clubHref("puncte")}>Vezi istoricul punctelor</Link></div>
    </section>
    <form className="site-panel personal-panel club-activation-form" onSubmit={event=>{event.preventDefault();setMessage(updateDemoClub(readPreferences(event.currentTarget))?"Preferințele demonstrative au fost salvate.":"Salvarea nu este disponibilă.");}}>
      <h2>Preferințe membership</h2>
      <PreferenceFields events={member.preferences.events} promotions={member.preferences.promotions} />
      <div className="club-actions"><button className="club-button club-primary" type="submit">Salvează preferințele</button>
        <button className="club-button club-outline" type="button" onClick={()=>setConfirm(true)}>Dezactivează simularea</button></div>
      <p role="status">{message}</p>
    </form>
    {confirm&&<ModalFrame title="Dezactivează membership-ul demonstrativ" close={()=>setConfirm(false)} className="club-dialog">
      <p>Poți reactiva demonstrația mai târziu cu același istoric.</p>
      <button className="club-button club-primary" type="button" onClick={()=>{if(deactivateDemoClub())setConfirm(false);else setMessage("Dezactivarea nu este disponibilă în acest browser.");}}>Confirmă dezactivarea</button>
    </ModalFrame>}
  </>;
}

function PointsHistory(){
  const state=useClub();
  const transactions=ledger(state);
  return <section className="site-panel personal-panel">
    <h2>{pointsBalance(transactions)} puncte disponibile</h2>
    <p>Istoric demonstrativ. Punctele în așteptare intră în sold după confirmare.</p>
    {state.membership?.status!=="active"?<ClubJoinAction />:<ul className="club-records">
      {[...transactions].reverse().map(item=><li key={item.id}><div><strong>{item.title}</strong><p>{formatDate(item.createdAt)} · {item.status==="pending"?"În așteptare":item.status==="redeemed"?"Revendicare":"Confirmate"}</p></div>
        <strong>{item.points>0?"+":""}{item.points} puncte</strong></li>)}
    </ul>}
  </section>;
}

function RewardsCatalogue(){
  const state=useClub();
  const [selected,setSelected]=useState<string>();
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState("");
  const reward=rewards.find(item=>item.id===selected);
  const status=reward?rewardAvailability(state,reward):undefined;
  return <>
    <section className="site-panel personal-panel">
      <h2>Catalog demonstrativ</h2><p>{pointsBalance(ledger(state))} puncte disponibile. Alegerea unei recompense simulează consumul de puncte.</p>
      {state.membership?.status!=="active"&&<ClubJoinAction />}
      <p role="status">{message}</p>
    </section>
    <ul className="club-personal-cards">{rewards.map(item=>{
      const availability=rewardAvailability(state,item);
      return <li className="site-panel personal-panel" key={item.id}><div className="club-reward-photo"><Photo file={item.image} sizes="(max-width:680px) 45vw, 400px" /></div>
        <h2>{item.title}</h2><p>{item.description}</p><strong>{item.points} puncte · {availability.label}</strong>
        <button className="club-button club-outline" type="button" onClick={()=>{trackClub("reward-details",item.id);setMessage("");setSelected(item.id);}}>Vezi condițiile</button>
      </li>;
    })}</ul>
    {reward&&status&&<ModalFrame title={reward.title} close={()=>{if(!pending)setSelected(undefined);}} className="club-dialog">
      <p>{reward.terms}</p><p>{reward.points} puncte · {status.label}</p>
      <button className="club-button club-primary" type="button" disabled={pending||!status.allowed} onClick={async()=>{
        setPending(true);
        const result=await redeemDemoReward(reward.id);
        if(result.ok){trackClub("redeem-demo",reward.id);setSelected(undefined);}
        setMessage(result.message);
        setPending(false);
      }}>{pending?"Se confirmă…":"Confirmă revendicarea demonstrativă"}</button>
      {message&&!pending&&<p role="status">{message}</p>}
    </ModalFrame>}
  </>;
}

function Achievements(){
  return <section className="site-panel personal-panel">
    <h2>Insigne de explorat</h2><p>Exemple de realizări. Progresul se bazează pe activități confirmate.</p>
    <ul className="club-records">{achievements.map(item=><li key={item.id}><Medal aria-hidden="true" />
      <div><strong>{item.title}</strong><p>{item.description}</p></div><span>Blocată · 0/{item.required}</span></li>)}</ul>
  </section>;
}

function ClubExperiences(){
  return <section className="site-panel personal-panel">
    <h2>Participarea mea</h2><p>Înscrierile și istoricul participării sunt în pregătire. Calendarul Ride Together conține previzualizări demonstrative.</p>
    <Link className="club-button club-outline" href="/evenimente">Explorează calendarul <ArrowRight aria-hidden="true" /></Link>
    <Link className="club-button club-outline" href="/adventure-map">Explorează Adventure Map</Link>
  </section>;
}

function MemberOffers(){
  const {membership}=useClub();
  return <section className="site-panel personal-panel"><h2>Beneficii pentru membri</h2>
    <p>{membership?.status==="active"?"Momentan sunt disponibile doar exemplele din catalogul de recompense.":"Descoperă exemplele de beneficii Adventure Club."}</p>
    <div className="club-actions"><Link href={clubHref("rewards")} className="club-button club-outline">Exemple de recompense</Link>
      <Link href="/oferte" className="club-button club-outline">Oferte din catalog</Link><Link href="/service" className="club-button club-outline">Service &amp; Workshop</Link></div>
  </section>;
}

export function ClubPersonalView({section}:{section:Exclude<ClubSection,"inscriere"|"comunitate">}){
  return <>
    <ClubViewEvent subject={section} />
    <ClubTabs active={section} />
    {section==="membership"&&<MembershipOverview />}
    {section==="puncte"&&<PointsHistory />}
    {section==="rewards"&&<RewardsCatalogue />}
    {section==="realizari"&&<Achievements />}
    {section==="evenimente"&&<ClubExperiences />}
    {section==="oferte"&&<MemberOffers />}
  </>;
}
