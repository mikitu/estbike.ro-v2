import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AccountAccessForm } from "../../../components/account/account-forms";
import { Photo } from "../../../components/visuals";
import { accountLogin, accountPath } from "../../../lib/account-navigation";
import { accountChallengeCookie, websiteAccount } from "../../../lib/website-account";

export const metadata: Metadata = { title: "Acces în cont" };

export default async function AccountAccessPage({ searchParams }: { searchParams: Promise<{ pas?: string }> }) {
  const [{ pas }, jar, account] = await Promise.all([searchParams, cookies(), websiteAccount()]);
  if (account.status === "signed-in") redirect(accountPath);
  const hasChallenge = jar.has(accountChallengeCookie);
  const verifying = pas === "cod" && hasChallenge;
  return <main id="continut" className="shell account-access">
    <section className="site-panel account-access-card">
      <div className="account-access-form">
        <Link href={accountPath} className="arrow-link"><ArrowLeft aria-hidden="true" /> Contul meu</Link>
        <h1 className="site-page-title">{verifying ? "Verifică e-mailul" : "Acces în cont"}</h1>
        <p>{verifying ? "Introdu codul de șase cifre din e-mail. Codul expiră în 10 minute." : "Îți trimitem un cod pe e-mail. La prima conectare îți creăm contul."}</p>
        {pas === "cod" && !verifying && <p role="status">Codul a expirat. Solicită un cod nou.</p>}
        <AccountAccessForm key={verifying ? "code" : "email"} verifying={verifying} />
        {!verifying && hasChallenge && <Link className="arrow-link" href={accountLogin + "?pas=cod"}>Introdu codul primit</Link>}
      </div>
      <div className="account-access-photo"><Photo file="account/account-menu-hero.webp" sizes="(max-width: 760px) 92vw, 600px" /></div>
    </section>
  </main>;
}
