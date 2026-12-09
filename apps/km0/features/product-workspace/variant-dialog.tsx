"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function VariantDialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={wide ? "sku-drawer sku-drawer-wide" : "sku-drawer"}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className="sku-drawer-header">
        <h2>{title}</h2>
        <button type="button" aria-label="Închide" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="sku-drawer-body">{children}</div>
    </dialog>
  );
}
