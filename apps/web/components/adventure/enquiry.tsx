"use client";

import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Bell, Mail } from "lucide-react";
import type { PublicAdventureSession } from "../../../../packages/api-client/adventure";
import { bookingCaptcha } from "../service/booking-captcha";
import { sendAdventureEnquiry, type EnquiryContext } from "./enquiry-action";

const labels={ interest:"Anunță-mă când apar experiențe",information:"Cere detalii",participation:"Solicită participarea" };

export function AdventureEnquiryForm({context,captchaKey,sessions=[],privacyHref}:{
  context:EnquiryContext;captchaKey:string;sessions?:PublicAdventureSession[];privacyHref:string;
}) {
  const [pending,setPending]=useState(false);
  const [result,setResult]=useState<{id?:string;error?:string}>();
  const key=useRef<string|null>(null);
  const active=useRef(false);
  const mode=context.kind;
  const label=labels[mode];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    active.current=true;
    setPending(true);
    setResult(undefined);
    const form=new FormData(event.currentTarget);
    try {
      key.current??=crypto.randomUUID();
      const token=await bookingCaptcha(captchaKey,"adventure_enquiry");
      setResult(await sendAdventureEnquiry(context,form,token,key.current));
    } catch (error) { setResult({error:error instanceof Error?error.message:"Verificarea de securitate nu este disponibilă."}); }
    finally { active.current=false;setPending(false); }
  }
  if (mode==="participation"&&!sessions.length) return <section className="ah-panel" id="solicitare"><h2>Solicită participarea</h2>
    <p>Momentan nu sunt sesiuni deschise pentru cereri de participare.</p></section>;
  return <section className="ah-panel ah-form-panel" id="solicitare">
    <h2>{mode==="interest"?<Bell/>:<Mail/>}{label}</h2>
    {result?.id?<p role="status">Am primit solicitarea. {mode === "participation" && "Participarea este în așteptarea confirmării. "}Referință {result.id}.</p>:
      <form onSubmit={submit} onChange={()=>{if(!active.current)key.current=null;}} aria-busy={pending}>
        {mode==="participation"&&<><label>Sesiunea dorită<select name="sessionId" required>{sessions.map(session=><option key={session.id} value={session.id}>
          {new Intl.DateTimeFormat("ro-RO",{timeZone:session.timezone,dateStyle:"medium",timeStyle:"short"}).format(new Date(session.startsAt))} · {session.available} locuri
        </option>)}</select></label>
        <div className="ah-form-grid"><label>Număr de participanți<input required name="participantCount" type="number" min="1" max="100" defaultValue="1"/></label>
        <label>Experiență anterioară<input name="experienceLevel" maxLength={200}/></label></div></>}
        <label>Nume<input name="name" required autoComplete="name" maxLength={200}/></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
        {mode!=="interest"&&<><label>Telefon<input name="phone" autoComplete="tel" type="tel" maxLength={30}/></label>
          <label>Mesaj<textarea name="message" rows={3} maxLength={4000}/></label></>}
        <label className="ah-consent"><input type="checkbox" name="consent" required/>
          <span>Am citit <a href={privacyHref}>informarea privind datele personale</a> și sunt de acord să fiu contactat pentru această solicitare.</span>
        </label>
        {result?.error&&<p role="alert">{result.error}</p>}
        {!captchaKey&&<p>Formularul este temporar indisponibil.</p>}
        <button className="ah-button ah-primary" disabled={pending||!captchaKey}>{pending?"Se trimite…":mode==="interest"?"Înscrie-mă pe lista de interes":"Trimite cererea"}<ArrowRight/></button>
        {mode==="participation"&&<p className="ah-note">Trimiterea cererii nu confirmă locul. Echipa revine după evaluarea solicitării.</p>}
      </form>}
  </section>;
}
