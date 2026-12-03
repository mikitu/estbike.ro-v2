import type { Metadata } from "next";
import { OrderConfirmationPage } from "../../../components/shop/order-confirmation-page";

export const metadata: Metadata = {
  title: "Confirmare comandă demonstrativă",
  robots: { index: false, follow: false },
};

export default async function ConfirmationPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  return <OrderConfirmationPage id={orderId} />;
}
