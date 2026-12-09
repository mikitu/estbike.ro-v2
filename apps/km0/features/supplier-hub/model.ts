import type { components } from "../../../../packages/contracts/api";
import type { RegisterQuery } from "../../components/register";

export type Supplier = components["schemas"]["SupplierDirectoryRow"];
export const supplierPath = "/operatiuni/furnizori";

export const supplierTabs = [
  { key: "general", title: "Prezentare generală" },
  { key: "surse", title: "Conexiuni și surse" },
  { key: "catalog", title: "Catalog furnizor" },
  { key: "mapari", title: "Mapări" },
  { key: "comercial", title: "Condiții comerciale" },
  { key: "sincronizari", title: "Sincronizări" },
  { key: "documente", title: "Documente" },
] as const;
export type SupplierTab = (typeof supplierTabs)[number]["key"];

export function supplierUrl(state: RegisterQuery = {}, path = supplierPath) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) if (value && !(key === "view" && value === "general")) params.set(key, value);
  return path + (params.size ? "?" + params.toString() : "");
}

export function preferredIntegration(value?: Supplier["profile"]["integration"]) {
  return value === "api" ? "API · trimitere lot" : value === "csv" ? "Fișier CSV" : "Nespecificată";
}

export function httpsLink(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}
