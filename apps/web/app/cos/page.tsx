import type { Metadata } from "next";
import { BasketPage } from "../../components/shop/basket-page";

export const metadata: Metadata = {
  title: "Coșul tău",
  robots: { index: false, follow: false },
  alternates: { canonical: "/cos" },
};

export default BasketPage;
