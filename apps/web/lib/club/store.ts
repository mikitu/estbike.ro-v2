"use client";

import { useSyncExternalStore } from "react";
import { clubProgramme, emptyClubState, rewardAvailability, rewards, type ClubState, type Membership, type Redemption } from "./data";

const storageKey="estbike.club.demo.v1";
const changeEvent="estbike:club-preview-change";
const emptySnapshot=JSON.stringify(emptyClubState);
const validDate=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value));

function read(){
  try{return localStorage.getItem(storageKey)??emptySnapshot;}
  catch{return emptySnapshot;}
}

function parse(raw:string):ClubState{
  try{
    const stored=JSON.parse(raw) as Partial<ClubState>;
    const member=stored.membership;
    if(!member||member.isDemo!==true||!validDate(member.activatedAt)||!validDate(member.termsAcceptedAt)
      ||member.termsVersion!==clubProgramme.termsVersion||member.tierId!==clubProgramme.defaultTier
      ||!["active","suspended","inactive"].includes(member.status))return emptyClubState;

    const membership:Membership={status:member.status,tierId:member.tierId,activatedAt:member.activatedAt,termsVersion:member.termsVersion,
      termsAcceptedAt:member.termsAcceptedAt,preferences:{events:member.preferences?.events===true,promotions:member.preferences?.promotions===true},isDemo:true};
    let state:ClubState={membership,redemptions:[]};
    for(const record of Array.isArray(stored.redemptions)?stored.redemptions:[]){
      const reward=rewards.find(item=>item.id===record?.rewardId);
      if(reward&&record.isDemo===true&&validDate(record.createdAt)
        &&Date.parse(record.createdAt)>=Date.parse(member.activatedAt)&&Date.parse(record.createdAt)<=Date.now()
        &&rewardAvailability({...state,membership:{...membership,status:"active"}},reward,Date.parse(record.createdAt)).allowed){
        const redemption:Redemption={rewardId:reward.id,createdAt:record.createdAt,isDemo:true};
        state={membership,redemptions:[...state.redemptions,redemption]};
      }
    }
    return state;
  }catch{return emptyClubState;}
}

function subscribe(listener:()=>void){
  const storageChanged=(event:StorageEvent)=>{if(event.key===storageKey||event.key===null)listener();};
  addEventListener("storage",storageChanged);
  addEventListener(changeEvent,listener);
  return ()=>{removeEventListener("storage",storageChanged);removeEventListener(changeEvent,listener);};
}

export function useClub(){
  const snapshot=useSyncExternalStore(subscribe,read,()=>emptySnapshot);
  return parse(snapshot);
}

function save(state:ClubState){
  try{
    localStorage.setItem(storageKey,JSON.stringify(state));
    dispatchEvent(new Event(changeEvent));
    return true;
  }catch{return false;}
}

export function activateDemoClub(preferences:Membership["preferences"]){
  const state=parse(read());
  if(state.membership?.status==="active")return true;
  if(state.membership?.status==="suspended")return false;
  const now=new Date().toISOString();
  return save({membership:{status:"active",tierId:clubProgramme.defaultTier,activatedAt:state.membership?.activatedAt??now,termsVersion:clubProgramme.termsVersion,
    termsAcceptedAt:now,preferences,isDemo:true},redemptions:state.redemptions});
}

export function updateDemoClub(preferences:Membership["preferences"]){
  const state=parse(read());
  if(!state.membership)return false;
  return save({...state,membership:{...state.membership,preferences}});
}

export function deactivateDemoClub(){
  const state=parse(read());
  if(!state.membership)return false;
  return save({...state,membership:{...state.membership,status:"inactive"}});
}

export async function redeemDemoReward(rewardId:string){
  const redeem=()=>{
    const reward=rewards.find(item=>item.id===rewardId);
    const state=parse(read());
    if(!reward)return {ok:false,message:"Recompensa nu este disponibilă."};
    const status=rewardAvailability(state,reward);
    if(!status.allowed)return {ok:false,message:status.label+"."};
    const success=save({...state,redemptions:[...state.redemptions,{rewardId,createdAt:new Date().toISOString(),isDemo:true}]});
    return {ok:success,message:success?"Recompensa demonstrativă a fost revendicată.":"Nu am putut salva simularea în acest browser."};
  };
  try{return navigator.locks?await navigator.locks.request(storageKey,redeem):redeem();}
  catch{return {ok:false,message:"Nu am putut finaliza simularea. Încearcă din nou."};}
}
