import type { components } from "../../../../packages/contracts/api";

export type Category = components["schemas"]["ProductCategory"];
export type ObservedValue = components["schemas"]["UsedAttribute"];
export type DirectCount = { value: number; more: boolean };
export type CategoryPane = "atribute" | "produse";

const attributeNames: Record<string, string> = {
  universeIds: "Univers", productTypes: "Tip produs", materials: "Material", ridingStyles: "Stil de riding",
  size: "Mărime", colour: "Culoare",
};

export function normalize(text: string) {
  return text.toLocaleLowerCase("ro").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim();
}

export function categoryHref(path: string, id?: string, pane?: CategoryPane, query?: string, demo?: string) {
  const params = new URLSearchParams();
  if (demo) params.set("demo", demo);
  if (id) params.set("categoryId", id);
  if (pane === "produse") params.set("view", "produse");
  if (query) params.set("tree", query);
  return params.size ? path + "?" + params.toString() : path;
}

export function categoryHierarchy(categories: Category[]) {
  const byId = new Map(categories.map(category => [category.id, category]));
  const children = new Map<string | null, Category[]>();
  const ancestors = new Map<string, Category[]>();
  for (const category of categories) {
    const branch: Category[] = [];
    const visited = new Set([category.id]);
    let parent = category.parentId;
    while (parent && !visited.has(parent)) {
      const item = byId.get(parent);
      if (!item) break;
      branch.unshift(item);
      visited.add(item.id);
      parent = item.parentId;
    }
    const cyclic = parent !== null && visited.has(parent);
    const effectiveParent = cyclic ? null : branch.at(-1)?.id ?? null;
    ancestors.set(category.id, cyclic ? [] : branch);
    const siblings = children.get(effectiveParent) ?? [];
    siblings.push(category);
    children.set(effectiveParent, siblings);
  }
  return { byId, children, ancestors, roots: children.get(null) ?? [] };
}

export function counted(value: number) {
  return value.toLocaleString("ro-RO");
}

export function countLabel(count: DirectCount) {
  return (count.more ? ">" : "") + counted(count.value);
}

export function observedSource(item: Pick<ObservedValue, "key" | "level">) {
  if (item.level === "sku") return "Variante SKU";
  return Object.hasOwn(attributeNames, item.key) ? "Filtre de catalog" : "Specificații";
}

export function observedName(key: string) {
  return attributeNames[key] ?? key;
}
