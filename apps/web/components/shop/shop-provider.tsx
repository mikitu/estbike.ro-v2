"use client";

import Link from "next/link";
import { CheckCircle2, X } from "lucide-react";
import { useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useAccountLists } from "../../lib/account-lists";
import {
  addProduct, clearBasket, dismissShopNotice, getServerShopSnapshot, getShopSnapshot,
  removeLine, resolveBasket, setQuantity, subscribe, toggleFavorite, toggleVehicleComparison,
} from "../../lib/shop/store";
import "./shop-basket.css";

export function useShop() {
  const state = useSyncExternalStore(subscribe, getShopSnapshot, getServerShopSnapshot);
  const account = useAccountLists();
  const favorites = account.lists?.favorites ?? (account.status === "guest" ? state.favorites : []);
  const favoritesReady = Boolean(account.lists || (account.status === "guest" && state.ready));
  const basket = useMemo(() => resolveBasket(state.selections), [state.selections]);

  return {
    ready: state.ready,
    basket,
    basketCount: basket.reduce((count, line) => count + line.quantity, 0),
    favorites,
    favoritesReady,
    isFavorite: (id: string) => favorites.includes(id),
    toggleFavorite,
    vehicleComparison: state.vehicleComparison,
    toggleVehicleComparison,
    addProduct,
    setQuantity,
    removeLine,
    clearBasket,
    orders: state.orders,
  };
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const { notice } = useSyncExternalStore(subscribe, getShopSnapshot, getServerShopSnapshot);

  return (
    <>
      {children}
      <aside className={notice ? "shop-basket-notice" : "sr-only"} role="status" aria-live="polite" aria-atomic="true">
        {notice && <>
          {notice.showBasket && <CheckCircle2 size={21} aria-hidden="true" />}
          <div>
            <p>{notice.message}</p>
            {notice.showBasket && <Link href="/cos" onClick={dismissShopNotice}>Vezi coșul</Link>}
          </div>
          <button type="button" aria-label="Închide notificarea" onClick={dismissShopNotice}><X size={18} aria-hidden="true" /></button>
        </>}
      </aside>
    </>
  );
}
