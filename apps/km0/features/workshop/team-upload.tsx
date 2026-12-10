"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendToStorage } from "../../lib/send-to-storage";
import { completeCertificationUpload,startCertificationUpload } from "./team-actions";

export function CertificationUpload({id}:{id:string}) {
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[progress,setProgress]=useState(0);
  const router=useRouter();
  return <form className="operation-form" onSubmit={async event=>{
    event.preventDefault();
    if (busy) return;
    const form=event.currentTarget,file=new FormData(form).get("evidence");
    if (!(file instanceof File)||file.type!=="application/pdf"||file.size<5||file.size>10485760) {
      setMessage("Alege un document PDF de maximum 10 MB.");return;
    }
    setBusy(true);setProgress(0);setMessage("");
    try {
      const {result,error}=await startCertificationUpload(id,file.name,file.size);
      if (!result) {setMessage(error??"Autorizația de încărcare nu este disponibilă.");return;}
      await sendToStorage(result.url,result.fields,file,setProgress);
      const outcome=await completeCertificationUpload(id,result.uploadId);
      setMessage(outcome.message);form.reset();router.refresh();
    } catch {setMessage("Încărcarea documentului a eșuat.");}
    finally {setBusy(false);}
  }}>
    <fieldset disabled={busy}>
      <label>Dovadă PDF<input type="file" name="evidence" accept="application/pdf" required/></label>
      <button className="km0-action" type="submit">{busy?"Se încarcă "+progress+"%":"Încarcă dovada"}</button>
    </fieldset>
    {message&&<p role="status">{message}</p>}
  </form>;
}
