import { ChartNoAxesColumn, Globe, LayoutGrid, Link2, Package } from "lucide-react";
import { hasAllPermissions, type Principal } from "../../lib/access";
import type { Product, Workspace } from "./types";

type Count = (product: Product, data: Workspace) => number;

export const productGroups = [
  { id: "overview", label: "Prezentare generală", icon: LayoutGrid, workspaces: [
    { id: "general", label: "Prezentare generală" },
  ] },
  { id: "product", label: "Informații produs", icon: Package, workspaces: [
    { id: "media", label: "Imagini și media", count: (_: Product, data: Workspace) => data.media.length },
    { id: "specificatii", label: "Specificații și atribute" },
    { id: "sku", label: "Variante SKU", count: (product: Product) => product.variants.length },
  ] },
  { id: "commercial", label: "Comercial", icon: ChartNoAxesColumn, workspaces: [
    { id: "preturi", label: "Prețuri și promoții", grants: ["pricing.read"] },
    { id: "stocuri", label: "Stocuri și locații", grants: ["inventory.read", "locations.read"] },
  ] },
  { id: "relationships", label: "Relații și clienți", icon: Link2, workspaces: [
    { id: "compatibilitate", label: "Compatibilitate", grants: ["compatibility.review"] },
    { id: "asociate", label: "Produse asociate", count: (_: Product, data: Workspace) => data.related.length + data.complementary.length },
    { id: "recenzii", label: "Recenzii și întrebări", count: (_: Product, data: Workspace) => data.reviews.length + data.questions.length },
  ] },
  { id: "publishing", label: "Publicare și audit", icon: Globe, workspaces: [
    { id: "publicare", label: "SEO și publicare" },
    { id: "istoric", label: "Istoric", grants: ["products.manage"], count: (_: Product, data: Workspace) => data.history.length },
  ] },
] as const;

export type Tab = (typeof productGroups)[number]["workspaces"][number]["id"];
type Definition = { id: Tab; label: string; grants?: readonly string[]; count?: Count };
const workspaces: readonly Definition[] = productGroups.flatMap<Definition>(group => group.workspaces);

export function productWorkspace(tab: Tab) {
  return workspaces.find(workspace => workspace.id === tab)!;
}

export function canOpenProductWorkspace(principal: Principal, tab: Tab) {
  return hasAllPermissions(principal, ["products.read", ...(productWorkspace(tab).grants ?? [])]);
}

export function productWorkspaceHref(productId: string, tab: Tab) {
  const base = "/operatiuni/produse/" + encodeURIComponent(productId);
  return tab === "general" ? base : base + "?tab=" + tab;
}

export function resolveProductWorkspace(query: { tab?: string; actiune?: string }): Tab {
  const match = workspaces.find(workspace => workspace.id === query.tab);
  if (match) return match.id;
  if (query.actiune === "sku" || query.actiune === "optiuni") return "sku";
  return query.actiune === "publica" ? "publicare" : "general";
}
