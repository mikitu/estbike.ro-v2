import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { ImportBrowserLists } from "../../components/account/account-list-sync";
import { PersonalArea, PersonalShortcut } from "../../components/account/personal-area";
import { accountLinks, accountLogin } from "../../lib/account-navigation";
import { websiteAccount } from "../../lib/website-account";

export default async function AccountPage() {
  const account = await websiteAccount();
  return <PersonalArea title="Contul meu" photo="account/account-menu-hero.webp">
    {account.status === "guest" && <section className="site-panel personal-panel personal-access">
      <span className="personal-icon"><Mail aria-hidden="true" /></span>
      <div>
        <h2 className="site-section-title">Acces cu e-mailul</h2>
        <p>Primești un cod de unică folosință. La prima verificare îți creăm contul EST BIKE.</p>
      </div>
      <Link className="site-action site-action-primary" href={accountLogin}>Intră sau creează cont <ArrowRight aria-hidden="true" /></Link>
    </section>}
    {account.status === "signed-in" && <section className="site-panel personal-panel personal-access">
      <span className="personal-icon"><Mail aria-hidden="true" /></span>
      <div><h2 className="site-section-title">Contul tău EST BIKE</h2><p>{account.profile.email}</p></div>
      <Link className="site-action" href={accountLinks.settings.href}>Setări cont <ArrowRight aria-hidden="true" /></Link>
    </section>}
    {account.status === "unavailable" && <p className="site-panel personal-panel" role="status">Contul este momentan indisponibil. Reîncarcă pagina pentru a încerca din nou.</p>}
    {account.status === "signed-in" && <ImportBrowserLists />}
    <div className="personal-shortcuts">
      <PersonalShortcut destination="garage" description="Vehicule, programări și întreținere." />
      <PersonalShortcut destination="orders" description="Istoricul comenzilor și acces la magazin." />
      <PersonalShortcut destination="favorites" description="Produsele și vehiculele salvate." />
      <PersonalShortcut destination="kits" description="Echipamentele pe care le-ai configurat." />
    </div>
  </PersonalArea>;
}
