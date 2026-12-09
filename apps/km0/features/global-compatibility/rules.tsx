"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { CompatibilityWorkspace } from "../product-workspace/compatibility";
import type { FitmentPage } from "../product-workspace/compatibility-actions";
import type { Product } from "../product-workspace/types";

export function CentreRules({ product, fitment, canConfigure, verification, startRule, returnTo }: {
  product: Product; fitment?: FitmentPage; canConfigure: boolean; verification: boolean; startRule: boolean; returnTo: string;
}) {
  const router = useRouter();
  const dirty = useRef(false);
  return <div className="pim centre-rules" onClickCapture={event => {
    if (!dirty.current || !(event.target instanceof HTMLElement) || !event.target.closest("a")) return;
    if (!confirm("Părăsești regula fără să salvezi?")) {
      event.preventDefault();
      event.stopPropagation();
    }
  }}>
    <CompatibilityWorkspace product={product} canReview canConfigure={canConfigure} mark={value => { dirty.current = value; }}
      catalogue={{
        initialData: fitment, verificationOnly: verification, startRule,
        closeStart: message => router.replace(returnTo + (message ? (returnTo.includes("?") ? "&" : "?") + "regulaSalvata=1" : ""), { scroll: false }),
        onChanged: () => router.refresh(),
      }} />
  </div>;
}
