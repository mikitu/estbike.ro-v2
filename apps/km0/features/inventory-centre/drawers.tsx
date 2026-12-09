"use client";

import { useRouter } from "next/navigation";
import { InventoryAdjustmentForm, InventoryDetails } from "../product-workspace/inventory-drawers";
import type { InventoryData } from "../product-workspace/inventory-data";
import type { Variant } from "../product-workspace/variant-data";
import type { Product, Workspace } from "../product-workspace/types";
import type { ReactNode } from "react";

export function StockInspector({ product, data, inventory, variant, site, location, returnTo, adjustHref }: {
  product: Product; data: Workspace; inventory: InventoryData; variant: Variant; site: string;
  location: string; returnTo: string; adjustHref?: string;
}) {
  const router = useRouter();
  return <div className="pim"><InventoryDetails product={product} variant={variant} data={data}
    inventory={inventory} site={site} initialLocation={location} identifier={<p className="taxonomy-soft">EAN necunoscut</p>}
    close={() => router.replace(returnTo, { scroll: false })}
    adjust={adjustHref ? (selected) => {
      const href = new URL(adjustHref, window.location.origin);
      if (selected) href.searchParams.set("location", selected);
      router.replace(href.pathname + href.search, { scroll: false });
    } : undefined} /></div>;
}

export function StockAdjustment({ identity, variantId, location, balance, returnTo }: {
  identity: ReactNode; variantId: string; location: { id: string; name: string };
  balance?: Pick<InventoryData["balances"][number], "locationId" | "quantity" | "lastMovementId">;
  returnTo: string;
}) {
  const router = useRouter();
  return <div className="pim"><InventoryAdjustmentForm identity={identity} variantId={variantId}
    warehouses={[location]} initialLocation={location.id} balances={balance ? [balance] : []}
    close={() => router.replace(returnTo, { scroll: false })} updated={(message) => {
      if (!message) {
        router.refresh();
        return;
      }
      const href = new URL(returnTo, window.location.origin);
      href.searchParams.set("miscare", "salvata");
      router.replace(href.pathname + href.search, { scroll: false });
      router.refresh();
    }} /></div>;
}
