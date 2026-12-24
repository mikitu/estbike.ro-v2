import type { Metadata } from "next";
import Link from "next/link";
import { ImportBrowserLists } from "../../../components/account/account-list-sync";
import { AccountLogoutForm } from "../../../components/account/account-forms";
import { PersonalArea } from "../../../components/account/personal-area";
import { accountLinks, accountLogin } from "../../../lib/account-navigation";
import { websiteAccount } from "../../../lib/website-account";

export const metadata: Metadata = { title: "Setări cont" };

export default async function AccountSettingsPage() {
  const account = await websiteAccount();
  return <PersonalArea pathname={accountLinks.settings.href} title="Setări cont">
    <section className="site-panel personal-panel">
      {account.status === "signed-in" ? <>
        <h2 className="site-section-title">Autentificare</h2>
        <dl className="account-details"><dt>Adresă de e-mail verificată</dt><dd>{account.profile.email}</dd></dl>
        <AccountLogoutForm />
      </> : account.status === "guest" ? <>
        <h2 className="site-section-title">Acces cu e-mailul</h2>
        <p>Intră în cont pentru a vedea adresa verificată și a gestiona sesiunea.</p>
        <Link className="site-action site-action-primary" href={accountLogin}>Intră sau creează cont</Link>
      </> : <p role="status">Setările sunt momentan indisponibile. Încearcă din nou mai târziu.</p>}
    </section>
    {account.status === "signed-in" && <ImportBrowserLists />}
  </PersonalArea>;
}
