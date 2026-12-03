import type { Metadata } from "next";
import { FavoritesPage } from "../../components/shop/favorites-page";

export const metadata: Metadata = {
  title: "Produse favorite",
  robots: { index: false, follow: false },
  alternates: { canonical: "/favorite" },
};

export default FavoritesPage;
