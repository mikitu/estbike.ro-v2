"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function ModalFrame({ title, children, close, className, id: dialogId }: { id?: string; title: string; children: ReactNode; close: () => void; className: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    return () => { if (node?.open) node.close(); };
  }, []);
  return <dialog id={dialogId} ref={dialog} className={className} aria-labelledby={id} onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2 id={id}>{title}</h2><button type="button" aria-label="Închide dialogul" onClick={close}><X aria-hidden="true" /></button></header>
    {children}
  </dialog>;
}
