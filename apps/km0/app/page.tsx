import { ArrowRight, CircleAlert, KeyRound, Mail } from "lucide-react";
import { AccessSubmit } from "../components/access-submit";
import { Entry } from "../components/entry";
import { applicationMode } from "../lib/access";
import { changeAccessEmail, confirmAccessCode, login, requestAccessCode, resendAccessCode } from "../lib/login-actions";
import { redirect } from "next/navigation";
import { developmentAutoLogin, localConfig, readSession } from "../lib/session";
import { emailSessionConfig, pendingEmail } from "../lib/email-session";

const messages: Record<string, string> = {
  invalid: "Codul local este incorect.",
  expired: "Sesiunea API a expirat sau a fost revocată. Emite o sesiune de dezvoltare nouă.",
  unavailable: "Autentificarea este momentan indisponibilă. Încearcă din nou.",
  logout: "Sesiunea KM0 s-a închis. Revocarea sesiunii API nu a putut fi confirmată.",
  email: "Verifică adresa de email și încearcă din nou.",
  code: "Codul nu a putut fi verificat. Verifică dacă ai introdus cel mai recent cod primit.",
  elapsed: "Cererea a expirat. Introdu adresa de email pentru a cere un cod nou.",
  sent: "Cererea de cod a fost înregistrată. Verifică inboxul și folderul Spam.",
  resent: "Ai cerut un cod nou. Folosește cel mai recent cod primit prin e-mail.",
  "request-unavailable": "Nu am putut înregistra cererea de cod. Încearcă din nou.",
  "resend-unavailable": "Nu am putut înregistra cererea pentru un cod nou. Încearcă din nou.",
  "verify-unavailable": "Nu am putut verifica codul acum. Încearcă din nou cu ultimul cod primit.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ access?: string }> }) {
  const mode = applicationMode(process.env);
  if (mode === "demo") {
    const Demo = (await import("../features/demo")).default;
    return <Demo />;
  }

  const { access } = await searchParams;
  const emailConfig = emailSessionConfig();
  const configured = emailConfig ?? localConfig();
  const automatic = await developmentAutoLogin();
  const session = configured || automatic ? await readSession().catch(() => null) : undefined;
  if (session) redirect("/operatiuni");
  const state = session === null ? "unavailable" : access;
  if (automatic && state !== "expired" && state !== "unavailable") redirect("/acces/dezvoltare");
  const awaitingCode = state === "sent" || state === "resent";
  const message = state && Object.hasOwn(messages, state) ? messages[state] : undefined;
  const emailNotice = message && <p className="notice access-notice" role={awaitingCode ? "status" : "alert"}>
    {awaitingCode ? <Mail size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />}
    <span>{message}</span>
  </p>;
  if (mode === "email") {
    const email = emailConfig && await pendingEmail(emailConfig);
    return <Entry>
      <h1>{email ? "Introdu codul" : "Intră în KM0"}</h1>
      {emailConfig && email ? <>
        <p>Introdu codul de 6 cifre pentru <strong>{email}</strong>. Codul este valabil 15 minute.</p>
        {emailNotice}
        <form action={confirmAccessCode}>
          <label htmlFor="email-code">Cod de autentificare</label>
          <div className="email-field"><KeyRound size={18} aria-hidden="true" />
            <input id="email-code" name="code" type="text" inputMode="numeric" required pattern="[0-9]{6}"
              maxLength={6} autoComplete="one-time-code" spellCheck={false} />
          </div>
          <AccessSubmit label="Verifică și intră în KM0" busy="Se verifică…" />
        </form>
        <div className="access-options">
          <form action={resendAccessCode}>
            <AccessSubmit label="Trimite alt cod" busy="Se înregistrează cererea…" appearance="secondary" />
          </form>
          <form action={changeAccessEmail}>
            <AccessSubmit label="Schimbă adresa" busy="Se revine la adresă…" appearance="secondary" />
          </form>
        </div>
      </> : emailConfig ? <>
        <p>Introdu adresa de email a contului de administrator pentru a primi codul de autentificare.</p>
        {!awaitingCode && emailNotice}
        <form action={requestAccessCode}>
          <label htmlFor="email">Adresă de email</label>
          <div className="email-field"><Mail size={18} aria-hidden="true" />
            <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" spellCheck={false} />
          </div>
          <AccessSubmit label="Trimite codul" busy="Se trimite cererea…" />
        </form>
      </> : <p>Autentificarea prin email necesită configurare.</p>}
    </Entry>;
  }
  return <Entry badge={mode === "local-api" ? "DEZVOLTARE" : undefined}>
    <h1>Intră în KM0</h1>
    {configured ? <>
      <p>Deschide sesiunea staff emisă pentru mediul local.</p>
      {message && <p className="notice" role="status">{message}</p>}
      <form action={login}>
        <label htmlFor="code">Cod local de acces</label>
        <div className="email-field"><input id="code" name="code" type="password" required maxLength={128} autoComplete="off" /></div>
        <button className="primary">Intră în panou <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
    </> : <p>{mode === "local-api" ? "Accesul local necesită configurarea sesiunii API." : "Accesul staff va fi disponibil când API-ul va putea emite sesiuni de producție."}</p>}
    {!configured && automatic && message && <p className="notice" role="status">{message}</p>}
  </Entry>;
}
