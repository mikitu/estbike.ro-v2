"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, LogOut } from "lucide-react";
import { useActionState, useState } from "react";
import { logoutAccount, requestAccountCode, verifyAccountCode } from "../../app/cont/actions";
import { useAccountLists } from "../../lib/account-lists";
import { accountLogin } from "../../lib/account-navigation";

export function AccountAccessForm({ verifying }: { verifying: boolean }) {
  const [state, submit, pending] = useActionState(verifying ? verifyAccountCode : requestAccountCode, {});
  const [value, setValue] = useState("");
  const field = verifying ? "code" : "email";
  return <form action={submit} className="account-form">
    <label htmlFor={field}>{verifying ? "Cod de acces" : "Adresă de e-mail"}</label>
    <input id={field} name={field} value={value} onChange={event => setValue(event.target.value)}
      type={verifying ? "text" : "email"} inputMode={verifying ? "numeric" : "email"}
      autoComplete={verifying ? "one-time-code" : "email"} required
      maxLength={verifying ? 6 : 254} pattern={verifying ? "[0-9]{6}" : undefined}
      aria-invalid={state.error ? true : undefined} aria-describedby={state.error ? "account-form-error" : undefined} />
    {state.error && <p className="account-form-error" id="account-form-error" role="alert">{state.error}</p>}
    <button className="site-action site-action-primary" disabled={pending}>
      {pending ? verifying ? "Se verifică…" : "Se trimite…" : verifying ? "Confirmă codul" : "Trimite codul"} <ArrowRight aria-hidden="true" />
    </button>
    {verifying && <Link className="arrow-link" href={accountLogin}><ArrowLeft aria-hidden="true" /> Schimbă adresa sau solicită alt cod</Link>}
  </form>;
}

export function AccountLogoutForm() {
  const [state, submit, pending] = useActionState(logoutAccount, {});
  const sync = useAccountLists();
  return <form action={submit} className="account-form">
    {state.error && <p className="account-form-error" role="alert">{state.error}</p>}
    <div><button className="site-action" disabled={pending || sync.pending}><LogOut aria-hidden="true" />{pending ? "Se închide sesiunea…" : "Ieși din cont"}</button></div>
  </form>;
}
