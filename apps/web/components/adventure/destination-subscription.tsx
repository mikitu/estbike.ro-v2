"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Bell } from "lucide-react";
import { bookingCaptcha } from "../service/booking-captcha";
import { sendDestinationSubscription } from "./destination-subscription-action";

export function DestinationSubscription({ slug, title, captchaKey, privacyHref, preview = false }: {
  slug: string; title: string; captchaKey: string; privacyHref: string; preview?: boolean;
}) {
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ error?: string; received?: boolean }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    if (preview) {
      setResult({ error: "Formularul de previzualizare nu înregistrează adrese de e-mail." });
      return;
    }
    active.current = true;
    setPending(true);
    setResult(undefined);
    const form = new FormData(event.currentTarget);
    try {
      const token = await bookingCaptcha(captchaKey, "adventure_enquiry");
      setResult(await sendDestinationSubscription(slug, form, token));
    } catch {
      setResult({ error: "Verificarea de securitate este indisponibilă. Încearcă din nou." });
    } finally {
      active.current = false;
      setPending(false);
    }
  }

  return <section className="adest-panel adest-subscription" aria-labelledby="adest-subscription-title">
    <div><h2 id="adest-subscription-title"><Bell aria-hidden="true"/>Anunță-mă când apar experiențe</h2>
      <p>Află când apar trasee noi și experiențe în zona {title}.</p></div>
    {result?.received ? <p role="status">Am înregistrat solicitarea pentru această destinație.</p> :
      <form onSubmit={submit} aria-busy={pending}>
        <div className="adest-subscription-fields">
          <label><span className="sr-only">Nume</span><input name="name" placeholder="Nume" required autoComplete="name" maxLength={200}/></label>
          <label><span className="sr-only">E-mail</span><input name="email" placeholder="E-mail" type="email" required autoComplete="email" maxLength={254}/></label>
          <button type="submit" className="site-action site-action-primary" disabled={pending || (!captchaKey && !preview)}>
            {pending ? "Se trimite…" : "Înscrie-mă"}<ArrowRight aria-hidden="true"/>
          </button>
        </div>
        <label className="adest-consent"><input type="checkbox" name="consent" required/>
          <span>Am citit <a href={privacyHref} target="_blank" rel="noopener noreferrer">informarea privind datele personale</a> și sunt de acord să fiu contactat pentru această destinație.</span>
        </label>
        {result?.error && <p role="alert">{result.error}</p>}
        {!captchaKey && !preview && <p role="status">Înscrierile sunt temporar indisponibile.</p>}
      </form>}
  </section>;
}
