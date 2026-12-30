"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { VariantDialog } from "../product-workspace/variant-dialog";
import { convertEntry, type DemoEntry } from "./convert-entry";

export function DemoConversion({ entry, destination, ancestor }: {
  entry: DemoEntry; destination: string; ancestor?: { name: string; href: string };
}) {
  const router = useRouter();
  const [open, show] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const brand = entry.kind === "brand";
  const title = brand ? "Transformă în marcă reală" : "Transformă în categorie reală";
  return <>
    <button type="button" className="taxonomy-action" onClick={() => { setError(null); show(true); }}>{title}</button>
    {open && <VariantDialog title={title} close={() => { if (!pending) show(false); }}>
      <div className="taxonomy-drawer-content taxonomy-conversion">
        <strong>{entry.name}</strong>
        {ancestor ? <>
          <p>Categoria face parte dintr-o ramură demo. Transformă mai întâi categoria „{ancestor.name}” în categorie reală.</p>
          <Link className="taxonomy-action" href={ancestor.href}>Deschide categoria părinte</Link>
        </> : <>
          <p>{brand ? "Marca își păstrează denumirea, sigla și produsele asociate." :
            "Categoria își păstrează denumirea și poziția în ierarhie. Subcategoriile rămân neschimbate."}</p>
          <p>Produsele demo rămân demo. Publicarea produselor nu se schimbă. Conversia este definitivă.</p>
        </>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" className="taxonomy-action" disabled={pending} onClick={() => show(false)}>Anulează</button>
          {!ancestor && <button type="button" className="taxonomy-action action-button" disabled={pending}
            onClick={() => start(async () => {
              const message = await convertEntry(entry);
              if (message) return setError(message);
              show(false);
              router.replace(destination, { scroll: false });
            })}>{pending ? "Se transformă…" : "Confirmă conversia"}</button>}
        </footer>
      </div>
    </VariantDialog>}
  </>;
}
