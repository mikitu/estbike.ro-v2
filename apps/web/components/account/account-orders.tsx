"use client";

import Link from "next/link";
import { ArrowRight, Package } from "lucide-react";
import { formatMoney } from "../../lib/shop/types";
import { useShop } from "../shop/shop-provider";

const dateFormat=new Intl.DateTimeFormat("ro-RO",{dateStyle:"medium"});

export function AccountOrders(){
  const {ready,orders}=useShop();
  return <section className="site-panel personal-panel">
    <h2 className="site-section-title">Comenzi demonstrative</h2>
    <p>Istoricul simulărilor din acest browser.</p>
    {!ready?<p role="status">Se încarcă istoricul…</p>:orders.length===0?<p>Nu ai simulat încă nicio comandă.</p>:
      <ul className="personal-orders">{[...orders].reverse().map(order=>{
        const date=Date.parse(order.createdAt);
        return <li key={order.id}>
          <Link href={"/comanda-confirmata/"+encodeURIComponent(order.id)}>
            <Package aria-hidden="true" />
            <span><strong>{order.id}</strong>{Number.isFinite(date)&&<time dateTime={order.createdAt}>{dateFormat.format(date)}</time>}</span>
            <span>{formatMoney(order.totals.total)}</span><ArrowRight aria-hidden="true" />
          </Link>
        </li>;
      })}</ul>}
  </section>;
}
