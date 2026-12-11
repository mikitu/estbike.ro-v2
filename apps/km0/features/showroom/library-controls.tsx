"use client";

import { useRouter } from "next/navigation";
import { useEffect,useState } from "react";
import { CataloguePicker } from "../../components/catalogue-picker";
import type { CatalogueOption } from "../../components/catalogue-combobox";
import { configurationModelFields } from "./actions";
import { sendToStorage } from "../../lib/send-to-storage";
import { finishFile,prepareFile } from "./library-actions";

export const applicabilityLabels={manufacturer:"Producător",model:"Model",configuration:"Variantă / configurație",accessory:"Accesoriu"} as const;
type Scope=keyof typeof applicabilityLabels;
export function Applicability({optional=false,accessory=true,initial}:{optional?:boolean;accessory?:boolean;initial?:CatalogueOption&{kind:Scope}}) {
  const [scope,setScope]=useState<Scope|"">(initial?.kind??(optional?"":"configuration"));
  const pickers={manufacturer:"manufacturer",model:"vehicleModel",configuration:"vehicle",accessory:"sku"} as const;
  const [model,setModel]=useState(initial?.kind==="model"&&!initial.reason?initial.id:undefined);
  const [details,setDetails]=useState<Awaited<ReturnType<typeof configurationModelFields>>>();
  const [generation,setGeneration]=useState("");
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!model)return;
    let current=true;
    configurationModelFields(model).then(result=>{if(current)setDetails(result);},()=>{if(current)setFailed(true);});
    return ()=>{current=false;};
  },[model]);
  return <>
    <label>Aplicabilitate<select name="target" required={!optional} value={scope} onChange={event=>{
      const nextScope=event.target.value as Scope|"";
      setScope(nextScope);setModel(nextScope==="model"&&initial?.kind==="model"&&!initial.reason?initial.id:undefined);
      setDetails(undefined);setGeneration("");setFailed(false);
    }}>
      <option value="">{optional?"General (fără vehicul)":"Alege"}</option>
      {Object.entries(applicabilityLabels).filter(([key])=>accessory||key!=="accessory").map(([key,label])=><option value={key} key={key}>{label}</option>)}
    </select></label>
    {scope&&<CataloguePicker combobox showroom={{usage:"associate"}} key={scope} kind={pickers[scope]} name="targetId" label={applicabilityLabels[scope]}
      selected={scope===initial?.kind?initial:undefined} onSelection={option=>{
        if(scope==="model"){setDetails(undefined);setGeneration("");setFailed(false);setModel(option?.id);}
      }}/>}
    {scope==="model"&&model&&(failed?<p role="alert">Anii și generațiile nu au putut fi încărcate. Selectează din nou modelul.</p>:
      details?<><label>Generație (opțional)<select name="generationId" value={generation} onChange={event=>setGeneration(event.target.value)}>
        <option value="">Toate generațiile</option>{details.generationRows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label><label>An model (opțional)<select name="year" key={generation} defaultValue="">
        <option value="">Toți anii</option>{details.yearRows.filter(row=>!row.inferred&&(!generation||row.generationId===generation)).map(row=>
          <option key={row.year} value={row.year}>{row.year}</option>)}
      </select></label></>:<p role="status">Se încarcă generațiile și anii model…</p>)}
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
