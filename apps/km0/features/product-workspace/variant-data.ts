import type { Product, Workspace } from "./types";

export type Variant = Product["variants"][number];
export type Dimension = Product["filterFacts"]["variantDimensions"][number];
export type Value = Dimension["values"][number];
export type Options = Record<string, Value>;

const dimensionNames: Record<string, string> = {
  size: "Mărime",
  colour: "Culoare",
  ean: "EAN",
  gtin: "GTIN",
  manufacturerPartNumber: "Cod producător",
};

export function dimensionName(key: string) {
  return dimensionNames[key] ?? key.replace(/[-_.]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function optionLabel(value: Value | undefined) {
  if (typeof value === "boolean") return value ? "Da" : "Nu";
  return value === undefined ? "—" : String(value);
}

export function sizeParts(value: Value) {
  const text = optionLabel(value);
  const match = /^(.+?)\s*\(([^)]+)\)$/.exec(text);
  return { name: match?.[1] ?? text, detail: match?.[2] };
}

export function optionSignature(dimensions: Dimension[], values: Options) {
  return JSON.stringify(
    dimensions.map(({ key }) => {
      const value = values[key];
      return typeof value === "string"
        ? value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ro") || null
        : (value ?? null);
    }),
  );
}

export function variantImage(data: Workspace, colour: Value | undefined) {
  return (
    data.media.find((image) => typeof colour === "string" && image.colours.includes(colour)) ??
    data.media.find((image) => image.role === "product")
  );
}

export function variantPrice(data: Workspace, product: Product, variant: Variant) {
  const own = data.prices.find((price) => price.id === variant.id);
  if (own) return { amount: own.price, source: "Preț variantă" };
  if (variant.demoPriceMinor !== null)
    return { amount: variant.demoPriceMinor, source: "Preț variantă · Demo" };
  return {
    amount: product.demoPriceMinor,
    source: product.demoPriceMinor !== null ? "Preț produs · Demo" : "Preț neînregistrat",
  };
}
