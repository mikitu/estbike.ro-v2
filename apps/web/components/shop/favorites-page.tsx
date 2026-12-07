"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { ShopEmptyState, ShopFlowHeader } from "./basket-common";
import { catalogueRepository } from "../../lib/shop/repository";
import { ProductGrid } from "./catalogue-product-card";
import { useShop } from "./shop-provider";

export function FavoritesPage() {
  const { ready, favorites } = useShop();
  const products = favorites.flatMap((id) => {
    const product = catalogueRepository.getById(id);
    return product ? [product] : [];
  });

  return (
    <main id="continut" className="shell shop-flow shop-favorites">
      <ShopFlowHeader title="Favorite" />
      <Link href="/vehicule/favorite" className="arrow-link">Vehicule favorite</Link>
      {!ready ? <p role="status" className="shop-flow-loading">Se încarcă favoritele…</p> :
        products.length > 0 ? <ProductGrid products={products} /> :
          <ShopEmptyState icon={Heart} title="Lista ta de favorite este goală">Salvează produsele care te interesează folosind inimioara de pe cardul de produs.</ShopEmptyState>}
    </main>
  );
}
