"use client";

import { CheckCircle2 } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { initialMutation } from "../../lib/mutation";
import { mutate } from "./actions";
import type { Owner } from "./model";

export function ConvertDemo({kind,id,revision,name,list,fromModel}:{
  kind:Owner;id:string;revision:number;name:string;list?:string;fromModel?:string;
}) {
  const [result,submit,pending]=useActionState(mutate.bind(null,kind,"convert",id,"general",undefined),initialMutation);
  const [dirty,setDirty]=useState(false);
  function convert() {
    const unsaved=Boolean(document.querySelector('.showroom-workspace form[data-dirty="true"]'));
    setDirty(unsaved);
    if (unsaved||pending) return;
    const warning=kind==="manufacturers"?"Modelele și configurațiile rămân demo.":
      kind==="models"?"Configurațiile rămân demo.":"Listarea comercială rămâne separată și nu se convertește.";
    if (!window.confirm(`Transformi „${name}” în fișă reală?\n\nFișa trece în ciornă și păstrează datele salvate. Verifică descrierea și imaginile înainte de publicare. Datele afișate doar din exemplele demo nu se transferă.\n\n${warning} Conversia este definitivă.`)) return;
    const form=new FormData();
    form.set("revision",String(revision));
    form.set("confirm","yes");
    if (list) form.set("list",list);
    if (fromModel) form.set("fromModel",fromModel);
    startTransition(()=>submit(form));
  }
  return <span className="showroom-conversion">
    <button type="button" className="km0-action action-button" disabled={pending} onClick={convert}>
      <CheckCircle2 size={16} aria-hidden="true"/>{pending?"Se transformă…":"Transformă în date reale"}
    </button>
    {(dirty||result.message)&&<span role="alert">{dirty?"Salvează sau anulează modificările înainte de conversie.":result.message}</span>}
  </span>;
}
