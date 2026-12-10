"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Building2,CarFront,Plus,Trash2 } from "lucide-react";
import { sendToStorage } from "../../lib/send-to-storage";
import { finishShowroomUpload,startShowroomUpload } from "./actions";
import { documentLabels,keys,type Asset,type Owner } from "./model";

export function ShowroomImage({id,src,brand=false}:{id?:string|null;src?:string;brand?:boolean}) {
  const [failed,setFailed]=useState(false);
  const image=id?"/showroom-media/"+id:src;
  return <span className="showroom-image" data-brand={brand||undefined}>
    {image&&!failed?<Image unoptimized src={image} alt="" width={96} height={64} onError={()=>setFailed(true)} />:
      brand?<Building2 size={19} aria-hidden/>:<CarFront size={20} aria-hidden/>}
  </span>;
}

export function SpecificationFields({initial={},hints=[]}:{initial?:Record<string,boolean|string|number>;hints?:readonly string[]}) {
  const [values,setValues]=useState(()=> (Object.entries(initial).length?Object.entries(initial):[["",""]])
    .map(([key,value],id)=>({id,key,value:String(value)})));
  const [next,setNext]=useState(values.length);
  return <div className="showroom-specs">
    {hints.length>0&&<p className="taxonomy-soft">Exemple pentru acest univers: {hints.join(", ")}. Include unitatea unde este cazul.</p>}
    {values.map(({id,key,value},index)=><div className="query-tools" key={id}>
      <label>Atribut<input name="specKey" aria-label={"Atribut "+(index+1)} defaultValue={key} maxLength={64} pattern="[A-Za-z0-9_.\-]{1,64}" /></label>
      <label>Valoare și unitate<input name="specValue" aria-label={"Valoare "+(index+1)} defaultValue={value} maxLength={500} /></label>
      <button type="button" className="km0-action km0-icon-action" aria-label={"Elimină atributul "+(index+1)}
        onClick={()=>setValues(current=>current.filter(row=>row.id!==id))}><Trash2 size={16}/></button>
    </div>)}
    {values.length<50&&<button type="button" className="km0-action" onClick={()=>{
      setValues(current=>[...current,{id:next,key:"",value:""}]);setNext(next+1);
    }}><Plus size={16}/> Adaugă atribut</button>}
  </div>;
}

export function ShowroomUpload({kind,id,revision,document=false,replaces}:{kind:Owner;id:string;revision:number;document?:boolean;replaces?:Asset}) {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[percent,setPercent]=useState(0);
  const router=useRouter();
  return <form className="table-card operation-form" onSubmit={async event=>{
    event.preventDefault();
    if (busy) return;
    const element=event.currentTarget,data=new FormData(element),file=data.get("file");
    if (!(file instanceof File)||file.size<1||file.size>8388608) {setMessage("Alege un fișier de maximum 8 MB.");return;}
    const mime=["image/png","image/jpeg","image/webp","application/pdf"].find(value=>value===file.type) as
      "image/png"|"image/jpeg"|"image/webp"|"application/pdf"|undefined;
    if (!mime) {setMessage("Format de fișier nesuportat.");return;}
    setBusy(true);setPercent(0);setMessage("");
    try {
      const type=replaces?.documentType??keys(documentLabels).find(value=>value===data.get("type"));
      const prepared=await startShowroomUpload(kind,id,{
        expectedRevision:revision,kind:document?"document":data.get("kind")==="logo"?"logo":"image",
        title:String(data.get("title")||file.name).slice(0,120),filename:file.name,mime,bytes:file.size,
        visibility:document&&(replaces?.visibility??data.get("visibility"))!=="public"?"internal":"public",
        documentType:document?type:undefined,supersedesId:replaces?.id,
      });
      if (!prepared.result) {setMessage(prepared.error);return;}
      await sendToStorage(prepared.result.url,prepared.result.fields,file,setPercent);
      const result=await finishShowroomUpload(kind,id,revision,prepared.result.uploadId);
      if (result.error) {setMessage(result.error);return;}
      element.reset();setMessage("Fișierul a fost asociat.");router.refresh();
    } catch {setMessage("Fișierul nu a putut fi încărcat.");}
    finally {setBusy(false);}
  }}>
    <h2>{replaces?"Încarcă versiunea nouă":document?"Încarcă document":"Încarcă imagine"}</h2>
    <fieldset disabled={busy}>
      <label>Titlu<input name="title" maxLength={120} defaultValue={replaces?.title} required /></label>
      {kind==="manufacturers"&&!document&&<label>Utilizare<select name="kind"><option value="logo">Logo</option><option value="image">Imagine showroom</option></select></label>}
      {document&&!replaces&&<><label>Tip document<select name="type" required>
        <option value="">Alege</option>{keys(documentLabels).map(type=><option key={type} value={type}>{documentLabels[type]}</option>)}</select></label>
        <label>Acces<select name="visibility" defaultValue="internal"><option value="internal">Intern</option><option value="public">Publicabil</option></select></label></>}
      <label>Fișier<input name="file" type="file" accept={document?"application/pdf":"image/png,image/jpeg,image/webp"} required /></label>
      <button type="submit" className="action-button">{busy?"Se încarcă "+percent+"%":"Încarcă fișierul"}</button>
    </fieldset>
    {message&&<p className="notice" role="status">{message}</p>}
  </form>;
}
