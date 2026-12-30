"use client";

import { ImageIcon, Trash2, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendToStorage } from "../../lib/send-to-storage";
import { finishShowroomUpload, removeManufacturerLogo, startShowroomUpload } from "./actions";
import { ShowroomImage } from "./controls";

const limit = 5 * 1024 * 1024;
const rasterTypes = ["image/png","image/jpeg","image/webp"] as const;

// Render SVG in the browser's image context and send only the validated raster copy to storage.
async function svgAsPng(file:File) {
  const url=URL.createObjectURL(new Blob([file],{type:"image/svg+xml"}));
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    if (!image.naturalWidth||!image.naturalHeight) throw new Error("Dimensiunile logo-ului sunt invalide.");
    const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const context=canvas.getContext("2d");
    if (!context) throw new Error("Conversia SVG este indisponibilă.");
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const png=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));
    if (!png) throw new Error("Fișierul SVG nu a putut fi convertit.");
    return new File([png],file.name.replace(/\.svg$/i,"")+".png",{type:"image/png"});
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ManufacturerLogo({id,revision,assetId,logoId,editable,storageConfigured,reason}:{
  id:string;revision:number;assetId:string|null;logoId?:string;editable:boolean;storageConfigured:boolean;reason?:string;
}) {
  const router=useRouter();
  const input=useRef<HTMLInputElement>(null);
  const lock=useRef(false);
  const [refreshing,refresh]=useTransition();
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState(0);
  const [feedback,setFeedback]=useState<{text:string;error?:boolean}>();
  const saved=(text:string)=>{
    setFeedback({text});
    refresh(()=>router.refresh());
  };

  function identityPending() {
    if (!input.current?.closest(".manufacturer-studio")?.querySelector(".studio-form[data-dirty]")) return false;
    setFeedback({text:"Salvează sau anulează modificările înainte de a schimba logo-ul.",error:true});
    return true;
  }

  async function upload(file:File) {
    if (lock.current||refreshing||identityPending()) return;
    if (!file.size||file.size>limit) {setFeedback({text:"Alege un logo de maximum 5 MB.",error:true});return;}
    lock.current=true;
    setBusy(true);setProgress(0);setFeedback(undefined);
    try {
      let image=file;
      if (file.type==="image/svg+xml"||/\.svg$/i.test(file.name)) {
        try {image=await svgAsPng(file);}
        catch {setFeedback({text:"SVG-ul nu poate fi deschis. Alege un SVG valid sau încarcă o imagine PNG.",error:true});return;}
      }
      const mime=rasterTypes.find(type=>type===image.type);
      if (!mime||image.size>limit) {
        setFeedback({text:"Alege un logo PNG, JPG, WebP sau SVG care încape în limita de 5 MB.",error:true});return;
      }
      const filename=image.name.length>180?"logo."+mime.slice("image/".length):image.name;
      const prepared=await startShowroomUpload("manufacturers",id,{expectedRevision:revision,
        kind:"logo",title:"Logo",filename,mime,bytes:image.size,visibility:"public"});
      if (!prepared.result) {setFeedback({text:prepared.error,error:true});return;}
      await sendToStorage(prepared.result.url,prepared.result.fields,image,setProgress);
      const result=await finishShowroomUpload("manufacturers",id,revision,prepared.result.uploadId);
      if (result.error) {setFeedback({text:result.error,error:true});return;}
      saved("Logo încărcat.");
    } catch {
      setFeedback({text:"Transferul către stocare a eșuat. Încearcă din nou.",error:true});
    } finally {
      lock.current=false;
      setBusy(false);
    }
  }

  async function remove() {
    if (!logoId||lock.current||refreshing||identityPending()||!window.confirm("Elimini logo-ul curent al producătorului?")) return;
    lock.current=true;
    setBusy(true);setFeedback(undefined);
    try {
      const result=await removeManufacturerLogo(id,logoId,revision);
      if (result.error) {setFeedback({text:result.error,error:true});return;}
      saved("Logo eliminat.");
    } catch {
      setFeedback({text:"Eliminarea logo-ului nu a putut fi confirmată.",error:true});
    } finally {
      lock.current=false;
      setBusy(false);
    }
  }

  return <section className="manufacturer-logo-card table-card" aria-label="Logo producător">
    <h2><ImageIcon size={18} aria-hidden/>Identitate vizuală</h2>
    <div className="manufacturer-logo-preview"><ShowroomImage key={assetId} id={assetId} brand/></div>
    {!assetId?<small>Niciun logo asociat</small>:<small className="brand-failure">Logo indisponibil. Verifică fișierul asociat.</small>}
    {editable&&storageConfigured&&<>
      <input type="file" ref={input} accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
        aria-label="Alege fișierul logo" hidden onChange={event=>{
          const file=event.currentTarget.files?.[0];
          event.currentTarget.value="";
          if (file) void upload(file);
        }}/>
      <div className="showroom-actions">
        <button type="button" className="km0-action" onClick={()=>input.current?.click()} disabled={busy||refreshing}>
          <Upload size={16}/>{busy&&progress>0?`Se încarcă ${progress}%`:logoId?"Înlocuiește logo":"Încarcă logo"}
        </button>
        {logoId&&<button type="button" className="km0-action km0-icon-action" data-destructive aria-label="Elimină logo"
          title="Elimină logo" onClick={remove} disabled={busy||refreshing}><Trash2 size={16}/></button>}
      </div>
      <small>PNG, JPG, WebP, SVG · maximum 5 MB · SVG se salvează ca PNG</small>
    </>}
    {editable&&!storageConfigured&&<p>Stocarea fișierelor este indisponibilă.</p>}
    {!editable&&reason&&<small>{reason}</small>}
    {feedback&&<p role={feedback.error?"alert":"status"}>{feedback.text}</p>}
  </section>;
}
