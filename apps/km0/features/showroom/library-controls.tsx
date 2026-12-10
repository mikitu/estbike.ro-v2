"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";
import { sendToStorage } from "../../lib/send-to-storage";
import { finishFile,prepareFile } from "./library-actions";

export const applicabilityLabels={manufacturer:"Producător",model:"Model",configuration:"Variantă / configurație",accessory:"Accesoriu"} as const;
type Scope=keyof typeof applicabilityLabels;
export function Applicability({optional=false,accessory=true,initial}:{optional?:boolean;accessory?:boolean;initial?:{kind:Scope;id:string;label:string}}) {
  const [scope,setScope]=useState<Scope|"">(initial?.kind??(optional?"":"configuration"));
  const pickers={manufacturer:"manufacturer",model:"vehicleModel",configuration:"vehicle",accessory:"sku"} as const;
  return <>
    <label>Aplicabilitate<select name="target" required={!optional} value={scope} onChange={event=>setScope(event.target.value as Scope|"")}>
      <option value="">{optional?"General (fără vehicul)":"Alege"}</option>
      {Object.entries(applicabilityLabels).filter(([key])=>accessory||key!=="accessory").map(([key,label])=><option value={key} key={key}>{label}</option>)}
    </select></label>
    {scope&&<CataloguePicker key={scope} kind={pickers[scope]} name="targetId" label={applicabilityLabels[scope]} selected={scope===initial?.kind?initial:undefined}/>}
    {scope==="model"&&<label>An model (opțional)<input name="year" type="number" min={1880} max={2200}/></label>}
    {!optional&&<label>Notă aplicabilitate<input name="note" maxLength={250}/></label>}
  </>;
}

const types=["application/pdf","image/png","image/jpeg","image/webp"] as const;
export function DocumentFile({id,revision}:{id:string;revision:number}) {
  const router=useRouter(),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[progress,setProgress]=useState(0);
  return <form className="table-card operation-form" onSubmit={async event=>{
    event.preventDefault();
    if (busy) return;
    const form=event.currentTarget,file=new FormData(form).get("file");
    if (!(file instanceof File)||file.size<1||file.size>8388608) {setMessage("Alege un fișier de maximum 8 MB.");return;}
    const mime=types.find(type=>type===file.type);
    if (!mime) {setMessage("Alege PDF, JPG, PNG sau WebP.");return;}
    setBusy(true);setMessage("");setProgress(0);
    try {
      const prepared=await prepareFile(id,{expectedRevision:revision,filename:file.name,mime,bytes:file.size});
      if (!prepared.result) {setMessage(prepared.error);return;}
      await sendToStorage(prepared.result.url,prepared.result.fields,file,setProgress);
      const completed=await finishFile(id,revision,prepared.result.uploadId);
      if (completed.error) {setMessage(completed.error);return;}
      form.reset();setMessage("Fișierul a fost încărcat.");router.refresh();
    } catch {setMessage("Transferul fișierului a eșuat.");}
    finally {setBusy(false);}
  }}><h2>Fișier document</h2><fieldset disabled={busy}>
    <label>Încarcă fișier<input name="file" type="file" accept={types.join(",")} required/></label>
    <button className="action-button" type="submit">{busy?"Se încarcă "+progress+"%":"Încarcă documentul"}</button>
  </fieldset>{message&&<p role="status" className="notice">{message}</p>}</form>;
}
