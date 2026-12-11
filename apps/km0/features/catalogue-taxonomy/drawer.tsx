"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MutationDrawerControls } from "../../components/mutation-form";
import { VariantDialog } from "../product-workspace/variant-dialog";
import { normalize } from "./model";

export function TaxonomyDrawer({ title, returnTo, editable, stickyActions, children }: {
  title: string; returnTo: string; editable?: boolean; stickyActions?:boolean; children: ReactNode;
}) {
  const router = useRouter();
  const content = useRef<HTMLDivElement>(null);
  const initial = useRef("");
  function formSnapshot(form: HTMLFormElement) {
    return JSON.stringify(Array.from(new FormData(form), ([key, value]) =>
      [key, value instanceof File ? [value.name, value.size, value.lastModified] : value]
    ).filter(([, value]) => Array.isArray(value) ? value[1] !== 0 : value !== ""));
  }
  useEffect(() => {
    const form = content.current?.querySelector("form");
    if (editable && form) initial.current = formSnapshot(form);
  }, [editable]);
  useEffect(()=>{
    if(!editable||!stickyActions)return;
    const preventLoss=(event:BeforeUnloadEvent)=>{
      const form=content.current?.querySelector("form");
      if(form&&initial.current!==formSnapshot(form))event.preventDefault();
    };
    window.addEventListener("beforeunload",preventLoss);
    return ()=>window.removeEventListener("beforeunload",preventLoss);
  },[editable,stickyActions]);
  function close() {
    if (content.current?.querySelector("form fieldset:disabled")) return;
    const form = content.current?.querySelector("form");
    if (editable && form && initial.current !== formSnapshot(form) && !window.confirm("Închizi fără să salvezi modificările?")) return;
    router.replace(returnTo, { scroll: false });
  }
  return <VariantDialog title={title} close={close} sticky={stickyActions}>
    <div ref={content} className="taxonomy-drawer-content">
      {stickyActions ? <MutationDrawerControls.Provider value={close}>{children}</MutationDrawerControls.Provider> : <>
        {children}
        <footer><button type="button" className="taxonomy-action" onClick={close}>{editable ? "Anulează" : "Închide detaliile"}</button></footer>
      </>}
    </div>
  </VariantDialog>;
}

export function ParentPicker({ options }: { options: { id: string; name: string }[] }) {
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState("");
  const filtered = options.filter(option => option.id === selected || normalize(option.name).includes(normalize(term)));
  return <div className="taxonomy-parent-picker">
    <label>Caută categorie părinte<input type="search" value={term} maxLength={120} onChange={event => setTerm(event.target.value)}
      onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} /></label>
    <label>Categorie părinte<select aria-label="Categorie părinte" name="parentId" value={selected} onChange={event => setSelected(event.target.value)}>
      <option value="">Categorie principală</option>
      {filtered.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
    </select></label>
    {term && !filtered.some(item => item.id !== selected) && <small>Nu există alte categorii potrivite.</small>}
  </div>;
}
