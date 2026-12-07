"use client";

import Link from "next/link";
import { ArrowRight, UserRound } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { accountCurrent, accountFeatures, accountLinks, accountLogin, accountQuickLinks, accountRegistration, demoGarageProfile, trackAccount } from "../../lib/account-navigation";
import { clubHref } from "../../lib/club/navigation";
import { useClub } from "../../lib/club/store";
import { garagePath } from "../../lib/service/config";
import { ModalFrame } from "../modal-frame";
import { AccountNavigationLinks } from "./account-links";
import { Photo } from "../visuals";

const mobileQuery = "(max-width: 640px)";
function subscribeViewport(listener:()=>void){
  const media=window.matchMedia(mobileQuery);
  media.addEventListener("change",listener);
  return ()=>media.removeEventListener("change",listener);
}
const readMobile=()=>window.matchMedia(mobileQuery).matches;
const readServer=()=>false;

function AccountIntroduction({demo}:{demo:boolean}){
  return <div className="account-intro">
    <Photo file="account/account-menu-hero.webp" sizes="(max-width: 640px) 95vw, 760px" />
    <span className="account-avatar"><UserRound aria-hidden="true" /></span>
    <div>
      <h2>Contul meu EST BIKE</h2>
      {demo&&<p className="account-demo">Salut, {demoGarageProfile.firstName}! · {demoGarageProfile.label}</p>}
      <p>Gestionează vehiculele, comenzile, aventurile și preferințele tale.</p>
      {!demo&&<div className="account-auth-actions">
        <a href={accountLogin} onClick={()=>trackAccount("login")}>Intră în cont</a>
        <a href={accountRegistration} onClick={()=>trackAccount("register")}>Creează un cont</a>
      </div>}
    </div>
  </div>;
}

function AccountFeatureGrid({pathname,demo,activeMember}:{pathname:string;demo:boolean;activeMember:boolean}){
  return <ul className="account-feature-grid">
    {accountFeatures.map(({key,title,summary,photo,position})=>{
      const {href,Icon}=accountLinks[key];
      const destination=key==="club"?activeMember?clubHref("membership"):demo?clubHref("inscriere"):href:href;
      const current=accountCurrent(pathname,key);
      const content=<>
        <div className="account-feature-photo" style={{"--account-photo-position":position} as React.CSSProperties}><Photo file={photo} sizes="(max-width: 640px) 44vw, (max-width: 950px) 42vw, 365px" /></div>
        <div className="account-feature-info">
          <h3><Icon aria-hidden="true" />{title}</h3>
          <p>{summary}</p>
          {key==="club"&&<small>{activeMember?"Membership demonstrativ":demo?"Activează demonstrația":"Pagina publică"}</small>}
          <ArrowRight className="account-feature-arrow" aria-hidden="true" />
        </div>
      </>;
      return <li key={key}>
        {key==="settings"?<a href={href} className="account-feature" onClick={()=>trackAccount("feature",key)}>{content}</a>:
          <Link href={destination} className="account-feature" aria-current={current} onClick={()=>trackAccount("feature",key)}>{content}</Link>}
      </li>;
    })}
  </ul>;
}

function AccountContent({pathname}:{pathname:string}){
  const demo=pathname===garagePath||pathname.startsWith(garagePath+"/");
  const activeMember=useClub().membership?.status==="active";
  return <div className="account-menu-content">
    <div className="account-menu-main"><AccountIntroduction demo={demo} /><AccountFeatureGrid pathname={pathname} demo={demo} activeMember={activeMember} /></div>
    <nav className="account-quick-nav" aria-label="Acces rapid la cont">
      <AccountNavigationLinks items={activeMember?[...accountQuickLinks,"rewards"]:accountQuickLinks} pathname={pathname} onSelect={key=>trackAccount("quick-link",key)} />
    </nav>
  </div>;
}

export function AccountMegaMenu({pathname,close}:{pathname:string;close:()=>void}){
  const mobile=useSyncExternalStore(subscribeViewport,readMobile,readServer);
  useEffect(()=>{
    trackAccount("open");
    return ()=>trackAccount("close");
  },[]);
  useEffect(()=>{
    if(!mobile)return;
    const overflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    return ()=>{document.body.style.overflow=overflow;};
  },[mobile]);

  if(mobile)return <ModalFrame id="account-menu" title="Meniu cont" close={close} className="account-mobile-drawer">
    <AccountContent pathname={pathname} />
  </ModalFrame>;

  return <div className="account-mega-menu" id="account-menu" aria-label="Contul meu EST BIKE">
    <AccountContent pathname={pathname} />
  </div>;
}
