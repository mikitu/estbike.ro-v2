import type { Metadata } from "next";
import { AccountOrders } from "../../../components/account/account-orders";
import { ExternalAccountActions, PersonalArea } from "../../../components/account/personal-area";
import { accountLinks } from "../../../lib/account-navigation";

export const metadata:Metadata={title:"Comenzile mele"};

export default function OrdersPage(){
  return <PersonalArea pathname={accountLinks.orders.href} title="Comenzile mele">
    <AccountOrders />
    <section className="personal-panel">
      <h2>Comenzi și facturi din magazin</h2>
      <p>Pentru comenzile reale, facturi și informații despre retururi, accesează contul din magazin.</p>
      <ExternalAccountActions />
    </section>
  </PersonalArea>;
}
