import type { Workspace } from "./types";

export type PricingData = NonNullable<Workspace["pricing"]>;
export type PriceRow = PricingData["rows"][number];
export type Currency = PriceRow["currency"];

export function decimalPrice(minor: string) {
  const amount = BigInt(minor);
  const positive = amount < 0n ? -amount : amount;
  const group = (positive / 100n).toLocaleString("ro-RO");
  return (amount < 0n ? "−" : "") + group + "," + (positive % 100n).toString().padStart(2, "0");
}

export function priceLabel(minor: string | null, currency: Currency) {
  return minor === null ? "—" : decimalPrice(minor) + " " + currency;
}

export function parsePrice(input: string): string | null {
  const value = input.trim();
  const match = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(value) ?? /^(\d+)\.(\d{1,2})$/.exec(value);
  if (!match) return null;
  const cents = match[1].replace(/\./g, "") + (match[2] ?? "").padEnd(2, "0");
  const normalized = cents.replace(/^0+(?=\d)/, "");
  return normalized.length <= 15 ? normalized : null;
}

export const pricingDate = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Bucharest",
});

export function priceSource(price?: PriceRow) {
  return price?.source === "registry"
    ? "Registru de prețuri"
    : price?.source === "demo"
      ? "Import demonstrativ"
      : "Preț neînregistrat";
}
