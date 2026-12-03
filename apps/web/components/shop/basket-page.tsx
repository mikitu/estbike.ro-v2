"use client";

import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { basketAvailabilityError, basketTotals, deliveryOptions, describeVariant, type BasketLine } from "../../lib/shop/store";
import { formatMoney } from "../../lib/shop/types";
import { Photo } from "../visuals";
import { ContinueShopping, OrderSummary, QuantitySelector, ShopEmptyState, ShopFlowHeader } from "./basket-common";
import { useShop } from "./shop-provider";

function BasketItem({ line }: { line: BasketLine }) {
  const { setQuantity, removeLine } = useShop();
  const { product, variant, quantity, unitPrice, maxQuantity, id } = line;

  return (
    <li className="shop-basket-item">
      <Link className="shop-basket-thumb" href={"/produse/" + product.slug} tabIndex={-1} aria-hidden="true">
        <Photo file={variant?.image ?? product.primaryImage} alt="" sizes="96px" />
      </Link>
      <div className="shop-basket-item-copy">
        <Link href={"/produse/" + product.slug}>{product.name}</Link>
        {variant && <p>{describeVariant(variant) || "Varianta selectată"} · {variant.sku}</p>}
        <p className="shop-unit-price">{formatMoney(unitPrice)} / buc.</p>
        {quantity > maxQuantity && <p className="shop-stock-error">Stoc disponibil: {maxQuantity} buc.</p>}
      </div>
      <QuantitySelector quantity={quantity} maximum={maxQuantity} label={"Cantitate pentru " + product.name} onChange={(next) => setQuantity(id, next)} />
      <strong className="shop-line-total">{formatMoney(unitPrice * quantity)}</strong>
      <button type="button" className="shop-remove-line" aria-label={"Elimină " + product.name + (variant ? " " + variant.sku : "")} onClick={() => removeLine(id)}>
        <X size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

export function BasketPage() {
  const { ready, basket, basketCount, clearBasket } = useShop();
  const error = basket.length > 0 ? basketAvailabilityError(basket) : undefined;

  return (
    <main id="continut" className="shell shop-flow shop-basket-page">
      <ShopFlowHeader title="Coșul tău">
        {ready && <p aria-live="polite">({basketCount} {basketCount === 1 ? "produs" : "produse"})</p>}
      </ShopFlowHeader>

      {!ready ? <p role="status" className="shop-flow-loading">Se încarcă coșul…</p> :
        basket.length === 0 ? <ShopEmptyState title="Coșul tău este gol">Explorează echipamentele pentru următoarea ta aventură.</ShopEmptyState> :
        <div className="shop-flow-columns">
          <div>
            <ul className="shop-basket-list">{basket.map((line) => <BasketItem key={line.id} line={line} />)}</ul>
            <div className="shop-basket-actions">
              <ContinueShopping />
              <button type="button" className="shop-flow-text-button" onClick={clearBasket}>Golește coșul</button>
            </div>
          </div>
          <OrderSummary totals={basketTotals(basket, deliveryOptions[0].cost)} shippingLabel="Livrare estimată (România)" showSecurity>
            {error ? <p className="shop-stock-error" role="alert">{error}</p> :
              <Link className="shop-action shop-action-primary" href="/checkout">Finalizează comanda <ArrowRight size={18} aria-hidden="true" /></Link>}
          </OrderSummary>
        </div>}
    </main>
  );
}
