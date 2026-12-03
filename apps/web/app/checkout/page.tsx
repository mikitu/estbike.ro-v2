import type { Metadata } from "next";
import { CheckoutPage } from "../../components/shop/checkout-page";

export const metadata: Metadata = {
  title: "Finalizează comanda demonstrativă",
  robots: { index: false, follow: false },
  alternates: { canonical: "/checkout" },
};

export default CheckoutPage;
