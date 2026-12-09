"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import type { MutationResult } from "../lib/mutation";
import { initialMutation } from "../lib/mutation";

export function MutationForm({ title, action, children, confirmation, copyReferences = false }: {
  title: string; action: (state: MutationResult, form: FormData) => Promise<MutationResult>; children?: ReactNode; confirmation?: string;
  copyReferences?: boolean;
}) {
  const [result, submit, pending] = useActionState(action, initialMutation);
  const [copyMessage, setCopyMessage] = useState("");
  return <form className="table-card operation-form" action={submit} onSubmit={(event) => {
    event.preventDefault();
    if (confirmation && !window.confirm(confirmation)) return;
    const data = new FormData(event.currentTarget);
    setCopyMessage("");
    startTransition(() => submit(data));
  }}>
    <h2>{title}</h2>
    <fieldset disabled={pending}>
      {children}<button className="action-button" type="submit">{pending ? "Se trimite…" : title}</button>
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
  </form>;
}
