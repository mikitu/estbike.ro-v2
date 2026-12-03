"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { formatMoney } from "../../lib/shop/types";
import type { OrderTotals } from "../../lib/shop/store";

export function ShopFlowHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="shop-flow-header">
      <div>
        <h1>{title}</h1>
        {children}
      </div>
      <p className="shop-demo-label">Magazin demonstrativ</p>
    </header>
  );
}

export function ShopEmptyState({ icon: Icon = ShoppingBag, title, children }: { icon?: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="shop-empty-state">
      <Icon size={41} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{children}</p>
      <Link className="shop-action shop-action-primary" href="/echipamente">Continuă cumpărăturile <ArrowRight size={17} aria-hidden="true" /></Link>
    </div>
  );
}

export function QuantitySelector({ quantity, maximum, onChange, label = "Cantitate" }: {
  quantity: number; maximum: number; onChange: (quantity: number) => void; label?: string;
}) {
  return (
    <div className="shop-quantity" role="group" aria-label={label}>
      <button type="button" aria-label="Scade cantitatea" disabled={quantity <= 1} onClick={() => onChange(quantity - 1)}>
        <Minus size={13} aria-hidden="true" />
      </button>
      <output aria-live="polite" aria-atomic="true">{quantity}</output>
      <button type="button" aria-label="Crește cantitatea" disabled={quantity >= maximum} onClick={() => onChange(quantity + 1)}>
        <Plus size={13} aria-hidden="true" />
      </button>
    </div>
  );
}

export function OrderSummary({ totals, children, items, shippingLabel = "Livrare (România)", showSecurity = false }: {
  totals: OrderTotals;
  children?: ReactNode;
  items?: ReactNode;
  shippingLabel?: string;
  showSecurity?: boolean;
}) {
  return (
    <aside className="shop-order-summary" aria-labelledby="shop-order-summary-title">
      <h2 id="shop-order-summary-title">Rezumat comandă</h2>
      {items}
      <dl className="shop-totals">
        <div><dt>Subtotal</dt><dd>{formatMoney(totals.subtotal)}</dd></div>
        {totals.discounts > 0 && <div className="shop-totals-discount"><dt>Reduceri</dt><dd>−{formatMoney(totals.discounts)}</dd></div>}
        <div><dt>{shippingLabel}</dt><dd>{formatMoney(totals.delivery)}</dd></div>
        <div className="shop-order-total"><dt>Total</dt><dd>{formatMoney(totals.total)}</dd></div>
      </dl>
      {children}
      {showSecurity && <p className="shop-payment-note"><ShieldCheck size={16} aria-hidden="true" /> Plată simulată</p>}
    </aside>
  );
}

export function ContinueShopping() {
  return <Link className="shop-action shop-action-outline" href="/echipamente"><ArrowLeft size={17} aria-hidden="true" /> Continuă cumpărăturile</Link>;
}
