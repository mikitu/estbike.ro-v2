"use client";

import Link from "next/link";
import { ArrowRight, Heart } from "lucide-react";
import { SavedListsStatus } from "../account/account-list-sync";
import { PersonalArea } from "../account/personal-area";
import { catalogueRepository } from "../../lib/shop/repository";
import { ProductGrid } from "./catalogue-product-card";
import { useShop } from "./shop-provider";

export function FavoritesPage() {
  const { favoritesReady, favorites } = useShop();
  const products = favorites.flatMap((id) => {
    const product = catalogueRepository.getById(id);
    return product ? [product] : [];
  });

  return (
    <PersonalArea pathname="/favorite" title="Favorite"
      actions={<Link className="site-action" href="/vehicule/favorite">Vehicule favorite <ArrowRight aria-hidden="true" /></Link>}>
      <SavedListsStatus />
      {favoritesReady && (
        products.length > 0 ? <ProductGrid products={products} /> :
          <section className="site-panel personal-panel personal-access">
            <span className="personal-icon"><Heart aria-hidden="true" /></span>
            <div><h2 className="site-section-title">Niciun produs favorit</h2><p>Salvează un produs folosind inimioara de pe card.</p></div>
            <Link className="site-action site-action-primary" href="/echipamente">Explorează echipamentele</Link>
          </section>)}
    </PersonalArea>
  );
}
