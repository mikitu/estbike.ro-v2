"use client";

import { createContext,startTransition,useActionState,useContext,useEffect,useState,type ReactNode } from "react";
import Link from "next/link";
import type { MutationResult } from "../lib/mutation";
import { initialMutation } from "../lib/mutation";

export const MutationDrawerControls=createContext<(() => void)|null>(null);

export function MutationForm({ title, heading = title, cancelHref, className, formId, action, children, confirmation, reloadOnCancel = false, copyReferences = false }: {
  title: string; action: (state: MutationResult, form: FormData) => Promise<MutationResult>; children?: ReactNode; confirmation?: string;
  reloadOnCancel?: boolean; copyReferences?: boolean; heading?: string | false; cancelHref?: string; className?: string; formId?: string;
}) {
  const [result, submit, pending] = useActionState(action, initialMutation);
  const [copyMessage, setCopyMessage] = useState("");
  const [editedAt,setEditedAt]=useState<MutationResult>();
  const dirty=editedAt!==undefined&&(editedAt===result||!result.saved);
  const closeDrawer=useContext(MutationDrawerControls);
  useEffect(()=>{
    if(!cancelHref||!dirty||pending) return;
    const prompt="Renunți la modificările nesalvate?";
    function navigation(event:MouseEvent) {
      if (event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button!==0) return;
      const link=event.target instanceof Element?event.target.closest("a[href]"):null;
      if (link instanceof HTMLAnchorElement&&link.href!==location.href&&
          !link.getAttribute("href")?.startsWith("#")&&(!link.target||link.target==="_self")&&!link.hasAttribute("download")&&
          !window.confirm(prompt)) event.preventDefault();
    }
    function unload(event:BeforeUnloadEvent) {event.preventDefault();event.returnValue="";}
    document.addEventListener("click",navigation,true);
    window.addEventListener("beforeunload",unload);
    return ()=>{
      document.removeEventListener("click",navigation,true);
      window.removeEventListener("beforeunload",unload);
    };
  },[cancelHref,dirty,pending]);
  const submitButton=<button className="action-button" type="submit" disabled={pending}>{pending ? "Se trimite…" : title}</button>;
  return <form id={formId} className={["table-card operation-form",className].filter(Boolean).join(" ")} action={submit}
    aria-busy={pending||undefined} data-dirty={dirty||undefined}
    onInput={cancelHref?()=>setEditedAt(result):undefined}
    onChange={cancelHref?event=>{
      if(!(event.target instanceof HTMLInputElement&&event.target.type==="file"))setEditedAt(result);
    }:undefined} onSubmit={(event) => {
    event.preventDefault();
    if (pending) return;
    if (confirmation && !window.confirm(confirmation)) return;
    const data = new FormData(event.currentTarget);
    setCopyMessage("");
    startTransition(() => submit(data));
  }}>
    {heading&&<h2>{heading}</h2>}
    <fieldset disabled={pending}>
      {children}{!formId&&!closeDrawer&&!cancelHref&&submitButton}
    </fieldset>
    {result.message && <p role="status" className="notice">{result.message}</p>}
    {result.references && <dl className="value-list">{Object.entries(result.references).map(([key, value]) =>
      <div key={key}><dt>{key}</dt><dd><code>{value}</code>{copyReferences && <button type="button" className="km0-action"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopyMessage("Cod copiat.");
          } catch {
            setCopyMessage("Selectează și copiază codul manual.");
          }
        }}>Copiază</button>}</dd></div>)}</dl>}
    {copyMessage && <p role="status">{copyMessage}</p>}
    {closeDrawer&&<footer className="mutation-drawer-controls">
      <button type="button" className="km0-action" disabled={pending} onClick={closeDrawer}>Anulează</button>{submitButton}
    </footer>}
    {!formId&&!closeDrawer&&cancelHref&&<footer className="mutation-drawer-controls">
      {dirty&&reloadOnCancel&&<span role="status">Modificări nesalvate</span>}
      {reloadOnCancel?<button type="button" className="km0-action" disabled={pending} onClick={()=>location.reload()}>Anulează</button>:
        <Link className="km0-action" href={cancelHref}>Anulează</Link>}{submitButton}
    </footer>}
  </form>;
}
