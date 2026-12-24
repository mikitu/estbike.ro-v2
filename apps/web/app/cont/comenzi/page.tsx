import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { AccountOrders } from "../../../components/account/account-orders";
import { PersonalArea } from "../../../components/account/personal-area";
import { accountLinks } from "../../../lib/account-navigation";
import { shopAccount } from "../../../lib/home";

export const metadata: Metadata = { title: "Comenzile mele" };

export default function OrdersPage() {
  return <PersonalArea pathname={accountLinks.orders.href} title="Comenzile mele">
    <section className="site-panel personal-panel">
      <h2 className="site-section-title">Comenzi și facturi din magazin</h2>
      <p>Istoricul comenzilor plasate în magazin, facturile și retururile sunt disponibile în contul din magazin.</p>
      <a className="site-action" href={shopAccount}>Deschide contul din magazin <ArrowUpRight aria-hidden="true" /></a>
    </section>
    <AccountOrders />
  </PersonalArea>;
}
