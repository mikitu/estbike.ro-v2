"use client";

import { ArrowRight } from "lucide-react";
import { useRef } from "react";
import { businessContact, stores } from "../../lib/business";

export function WorkshopDetails() {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button className="button button-outline" type="button" onClick={() => dialog.current?.showModal()}>
      Vezi atelierul <ArrowRight aria-hidden="true" />
    </button>
    <dialog className="svc-dialog" ref={dialog} aria-labelledby="svc-dialog-title">
      <h2 id="svc-dialog-title">Detalii atelier</h2>
      <p>Imagine conceptuală. Pentru lucrări, locația atelierului și program, discută cu echipa EST BIKE.</p>
      <a href={businessContact.tel}>{businessContact.phone}</a>
      <ul>{stores.map(store => <li key={store.slug}><a href={store.map}>{store.name} · {store.address}</a></li>)}</ul>
      <form method="dialog"><button className="button button-orange">Închide</button></form>
    </dialog>
  </>;
}
