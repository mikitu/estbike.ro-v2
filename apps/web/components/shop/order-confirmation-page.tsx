"use client";

import { CheckCircle2 } from "lucide-react";
import { formatMoney } from "../../lib/shop/types";
import { ContinueShopping, OrderSummary, ShopEmptyState, ShopFlowHeader } from "./basket-common";
import { useShop } from "./shop-provider";

export function OrderConfirmationPage({ id }: { id: string }) {
  const { ready, orders } = useShop();
  const order = orders.find((record) => record.id === id);

  return (
    <main id="continut" className="shell shop-flow shop-order-confirmation">
      {!ready ? <>
        <ShopFlowHeader title="Confirmare comandă" />
        <p role="status" className="shop-flow-loading">Se încarcă confirmarea…</p>
      </> : !order ? <>
        <ShopFlowHeader title="Confirmare comandă" />
        <ShopEmptyState title="Comanda demonstrativă nu este disponibilă">Confirmările sunt păstrate local, în browserul în care ai simulat comanda.</ShopEmptyState>
      </> : <>
        <div className="shop-confirmation-heading">
          <CheckCircle2 size={52} aria-hidden="true" />
          <ShopFlowHeader title="Mulțumim pentru comandă!" />
          <p>Număr comandă demonstrativă <strong>{order.id}</strong></p>
          <p>Simularea s-a încheiat. Nu se vor debita bani și nu se va expedia nicio comandă.</p>
        </div>
        <div className="shop-flow-columns">
          <div>
            <ul className="shop-order-record">
              {order.lines.map((line) => <li key={line.id}>
                <div>
                  <strong>{line.name}</strong>
                  {line.variant && <p>{line.variant}</p>}
                  <small>Cantitate: {line.quantity}</small>
                </div>
                <strong>{formatMoney(line.unitPrice * line.quantity)}</strong>
              </li>)}
            </ul>
            <dl className="shop-order-methods">
              <div><dt>Metoda de livrare</dt><dd>{order.delivery}</dd></div>
              <div><dt>Metoda de plată</dt><dd>{order.payment} · simulare</dd></div>
            </dl>
            <ContinueShopping />
          </div>
          <OrderSummary totals={order.totals} />
        </div>
      </>}
    </main>
  );
}
