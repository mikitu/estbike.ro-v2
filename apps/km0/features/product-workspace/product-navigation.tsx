import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { Principal } from "../../lib/access";
import { canOpenProductWorkspace, productGroups, productWorkspace, productWorkspaceHref, type Tab } from "./navigation";
import type { Product, Workspace } from "./types";
import "./product-navigation.css";

export function ProductNavigation({ product, data, tab, principal, relatedCount }: {
  product: Product;
  data: Workspace;
  tab: Tab;
  principal: Principal;
  relatedCount: number;
}) {
  const groups = productGroups.map(group => ({
    ...group,
    active: group.workspaces.some(workspace => workspace.id === tab),
    visible: group.workspaces.filter(workspace => canOpenProductWorkspace(principal, workspace.id)),
  })).filter(group => group.visible.length);
  const active = groups.find(group => group.active);
  return <div className="product-navigation">
    <nav className="product-navigation-primary" aria-label="Grupuri ale fișei de produs">
      {groups.map(group => {
        const Icon = group.icon;
        const hasChildren = group.id !== "overview";
        const destination = group.active && group.visible.some(workspace => workspace.id === tab) ? tab : group.visible[0].id;
        return <Link key={group.id} href={productWorkspaceHref(product.id, destination)}
          aria-current={group.active ? hasChildren ? "location" : "page" : undefined}>
          <Icon size={21} aria-hidden="true" /><span>{group.label}</span>
          {hasChildren && <ChevronDown size={15} className="product-navigation-indicator" aria-hidden="true" />}
        </Link>;
      })}
    </nav>
    {active && active.id !== "overview" && <nav className="product-navigation-secondary" aria-label={"Secțiuni din " + active.label}>
      {active.visible.map(({ id, label }) => {
        const count = id === "asociate" ? relatedCount : productWorkspace(id).count?.(product, data);
        return <Link key={id} href={productWorkspaceHref(product.id, id)} aria-current={id === tab ? "page" : undefined}>
          <span>{label}</span>{count !== undefined &&
            <small>{id === "istoric" && count >= 100 ? count + "+" : count}</small>}
        </Link>;
      })}
    </nav>}
  </div>;
}
