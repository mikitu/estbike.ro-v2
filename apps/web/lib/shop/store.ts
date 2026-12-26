import { accountListsSnapshot, changeAccountLists } from "../account-lists";
import { requiresFitCheck } from "../service/config";
import { vehicleRepository } from "../vehicles/data";
import { stores } from "../home";
import { catalogueRepository } from "./repository";
import type { ShopProduct, ShopVariant } from "./types";

export const deliveryOptions = [
  { id: "standard", name: "Curier standard", cost: 1900 },
  { id: "express", name: "Curier rapid", cost: 3900 },
  { id: "pickup", name: "Ridicare din magazin", cost: 0 },
] as const;
export const paymentOptions = [
  { id: "card", name: "Card online" },
  { id: "cash", name: "Ramburs" },
  { id: "transfer", name: "Transfer bancar" },
] as const;

export type DeliveryId = (typeof deliveryOptions)[number]["id"];
export type PaymentId = (typeof paymentOptions)[number]["id"];

export type BasketSelection = { productId: string; variantId?: string; quantity: number };
export type BasketLine = {
  id: string;
  product: ShopProduct;
  variant?: ShopVariant;
  quantity: number;
  unitPrice: number;
  maxQuantity: number;
};
export type OrderTotals = { subtotal: number; discounts: number; delivery: number; total: number };
export type DemoOrder = {
  id: string;
  createdAt: string;
  lines: { id: string; name: string; variant?: string; quantity: number; unitPrice: number }[];
  delivery: string;
  payment: string;
  totals: OrderTotals;
};
export type CheckoutSelection = { delivery: DeliveryId; payment: PaymentId; pickupStore?: string };

type ShopData = { selections: BasketSelection[]; favorites: string[]; orders: DemoOrder[]; vehicleComparison: string[] };
type ShopNotice = { message: string; showBasket?: boolean };
type ShopSnapshot = ShopData & { ready: boolean; notice?: ShopNotice };

// Only product/variant identifiers and order summaries are persisted. Contact and address
// fields are held by the checkout form and discarded when the customer leaves it.
const storageKey = "estbike.demo-shop.v1";
const emptyData: ShopData = { selections: [], favorites: [], orders: [], vehicleComparison: [] };
const serverSnapshot: ShopSnapshot = { ...emptyData, ready: false };

let snapshot = serverSnapshot;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
const subscribers = new Set<() => void>();

function publish(next: ShopSnapshot) {
  snapshot = next;
  subscribers.forEach((listen) => listen());
}

function read(): ShopData | undefined {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return emptyData;
    const stored = JSON.parse(raw) as Partial<ShopData> | null;
    return {
      selections: Array.isArray(stored?.selections) ? stored.selections.filter((item) =>
        item && typeof item.productId === "string" && Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
        (item.variantId === undefined || typeof item.variantId === "string")
      ) : [],
      favorites: Array.isArray(stored?.favorites)
        ? [...new Set(stored.favorites.filter((id) => typeof id === "string"))]
        : [],
      vehicleComparison: Array.isArray(stored?.vehicleComparison) ? [...new Set(stored.vehicleComparison.filter((id) => typeof id === "string"))].slice(0,3) : [],
      orders: Array.isArray(stored?.orders) ? stored.orders.filter(isStoredOrder) : [],
    };
  } catch {
    return undefined;
  }
}

function isStoredOrder(order: DemoOrder): boolean {
  return Boolean(order && typeof order.id === "string" && typeof order.delivery === "string" &&
    typeof order.payment === "string" && typeof order.createdAt === "string" && Array.isArray(order.lines) &&
    order.lines.every((line) => line && typeof line.id === "string" && typeof line.name === "string" &&
      (!line.variant || typeof line.variant === "string") &&
      Number.isSafeInteger(line.quantity) && Number.isSafeInteger(line.unitPrice)) &&
    order.totals && [order.totals.subtotal, order.totals.discounts, order.totals.delivery, order.totals.total]
      .every(Number.isSafeInteger));
}

function save(data: ShopData) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // Continue in memory when browser storage is unavailable.
  }
  publish({ ...data, ready: true, notice: snapshot.notice });
}

function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== storageKey) return;
  const data = read();
  if (data) publish({ ...data, ready: true, notice: snapshot.notice });
}

export function subscribe(listener: () => void) {
  const first = subscribers.size === 0;
  subscribers.add(listener);
  if (first) {
    window.addEventListener("storage", onStorage);
    if (!snapshot.ready) publish({ ...(read() ?? emptyData), ready: true });
  }
  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export const getShopSnapshot = () => snapshot;
export const getServerShopSnapshot = () => serverSnapshot;

function currentData(): ShopData {
  return { selections: snapshot.selections, favorites: snapshot.favorites, orders: snapshot.orders, vehicleComparison: snapshot.vehicleComparison };
}

function maxAvailable(product: ShopProduct, variant?: ShopVariant): number {
  const item = variant ?? product;
  return requiresFitCheck(product) || item.availability === "unavailable" ? 0 : item.stockQuantity;
}

function lineIdentifier(productId: string, variantId?: string) {
  return variantId ? productId + ":" + variantId : productId;
}

export function resolveBasket(selections: BasketSelection[]): BasketLine[] {
  return selections.flatMap(({ productId, variantId, quantity }) => {
    const product = catalogueRepository.getById(productId);
    if (!product || vehicleRepository.byShopProduct(product.id)) return [];
    const variant = product.variants.find(({ id }) => id === variantId);
    if (product.variants.length > 0 && !variant) return [];
    return [{
      id: lineIdentifier(productId, variantId),
      product,
      variant,
      quantity,
      maxQuantity: maxAvailable(product, variant),
      unitPrice: variant?.price ?? product.price,
    }];
  });
}

export function basketTotals(lines: readonly BasketLine[], delivery = 0): OrderTotals {
  const netSubtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const discounts = lines.reduce((sum, { product, quantity }) => {
    const reduction = Math.max(0, (product.originalPrice ?? product.price) - product.price);
    return sum + reduction * quantity;
  }, 0);
  return { subtotal: netSubtotal + discounts, discounts, delivery, total: netSubtotal + delivery };
}

export function basketAvailabilityError(lines: readonly BasketLine[]): string | undefined {
  const unavailable = lines.find(({ maxQuantity, quantity }) => quantity > maxQuantity);
  if (unavailable) return "Verifică stocul pentru „" + unavailable.product.name + "” în coș.";
  if (lines.length === 0) return "Coșul este gol. Adaugă un produs pentru a continua.";
}

export function notifyShop(message: string, showBasket = false) {
  clearTimeout(noticeTimer);
  publish({ ...snapshot, notice: { message, showBasket } });
  noticeTimer = setTimeout(dismissShopNotice, 5500);
}

export function dismissShopNotice() {
  clearTimeout(noticeTimer);
  publish({ ...snapshot, notice: undefined });
}

export function addProduct(product: ShopProduct, variant?: ShopVariant, quantity = 1): boolean {
  const current = catalogueRepository.getById(product.id);
  if (product.catalogueOnly || current?.catalogueOnly) {
    notifyShop("Cumpărarea este indisponibilă pentru acest produs.");
    return false;
  }
  if (current && vehicleRepository.byShopProduct(current.id)) {
    notifyShop("Cere o ofertă pentru acest vehicul din showroom.");
    return false;
  }
  if (current && requiresFitCheck(current)) {
    notifyShop("Solicită verificarea compatibilității înainte de a cumpăra această piesă.");
    return false;
  }
  const selected = current?.variants.find(({ id }) => id === variant?.id);
  if (!current || (current.variants.length > 0 && !selected)) {
    notifyShop("Alege o variantă disponibilă înainte de a adăuga produsul.");
    return false;
  }

  const data = currentData();
  const existing = data.selections.find((line) => line.productId === current.id && line.variantId === selected?.id);
  const nextQuantity = (existing?.quantity ?? 0) + quantity;
  const available = maxAvailable(current, selected);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || nextQuantity > available) {
    notifyShop(available > 0 ? "Ai atins limita de stoc pentru „" + current.name + "”." : "Produsul selectat este indisponibil.");
    return false;
  }

  const selections = existing
    ? data.selections.map((line) => line === existing ? { ...line, quantity: nextQuantity } : line)
    : [...data.selections, { productId: current.id, variantId: selected?.id, quantity }];
  save({ ...data, selections });
  notifyShop("„" + current.name + "” a fost adăugat în coș.", true);
  return true;
}

export function addBasketSelections(items: readonly BasketSelection[]): string | undefined {
  if (!items.length) return "Nu sunt produse eligibile.";
  const data = currentData();
  const selections = new Map(data.selections.map(item => [lineIdentifier(item.productId, item.variantId), item]));
  for (const item of items) {
    const product = catalogueRepository.getById(item.productId);
    const variant = product?.variants.find(candidate => candidate.id === item.variantId);
    if (!product || (Boolean(item.variantId) !== Boolean(variant)) || (product.variants.length && !variant)) return "Un produs sau o variantă nu mai este disponibilă.";
    if (vehicleRepository.byShopProduct(product.id)) return "Cere o ofertă pentru acest vehicul din showroom.";
    if (requiresFitCheck(product)) return "Solicită verificarea compatibilității pentru „" + product.name + "”.";
    const id = lineIdentifier(product.id, variant?.id);
    const quantity = (selections.get(id)?.quantity ?? 0) + item.quantity;
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || quantity > maxAvailable(product,variant)) return "Stoc insuficient pentru „" + product.name + "”. Coșul a rămas la selecția anterioară.";
    selections.set(id,{ productId:product.id, variantId:variant?.id, quantity });
  }
  save({ ...data,selections:[...selections.values()] });
  notifyShop("Kit-ul a fost adăugat în coș.",true);
}

export function setQuantity(lineId: string, quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return;
  const data = currentData();
  const line = resolveBasket(data.selections).find(({ id }) => id === lineId);
  if (!line || quantity > line.maxQuantity) return;
  save({ ...data, selections: data.selections.map((item) =>
    lineIdentifier(item.productId, item.variantId) === lineId ? { ...item, quantity } : item
  ) });
}

export function removeLine(lineId: string) {
  const data = currentData();
  save({ ...data, selections: data.selections.filter(({ productId, variantId }) => lineIdentifier(productId, variantId) !== lineId) });
}

export function clearBasket() {
  save({ ...currentData(), selections: [] });
}

export const browserFavorites = () => read()?.favorites ?? [];

export function toggleFavorite(productId: string) {
  const account = accountListsSnapshot();
  if (account.lists) {
    changeAccountLists([{ kind: "favorite", id: productId, saved: !account.lists.favorites.includes(productId) }]);
    return;
  }
  if (account.status !== "guest") return;
  const data = currentData();
  const favorites = data.favorites.includes(productId)
    ? data.favorites.filter((id) => id !== productId)
    : [...data.favorites, productId];
  save({ ...data, favorites });
}

export function describeVariant(variant?: ShopVariant) {
  return [variant?.size && "Mărime: " + variant.size, variant?.colour && "Culoare: " + variant.colour]
    .filter(Boolean)
    .join(" · ");
}

export function createDemoOrder({ delivery, payment, pickupStore }: CheckoutSelection):
  { order: DemoOrder; error?: never } | { order?: never; error: string } {
  const deliveryOption = deliveryOptions.find(({ id }) => id === delivery);
  const paymentOption = paymentOptions.find(({ id }) => id === payment);
  const pickupLocation = stores.find(({ slug }) => slug === pickupStore);
  if (!deliveryOption || !paymentOption || (delivery === "pickup" && !pickupLocation)) {
    return { error: "Alege metoda de livrare și metoda de plată." };
  }

  const data = currentData();
  const lines = resolveBasket(data.selections);
  const error = basketAvailabilityError(lines);
  if (error) return { error };

  const order: DemoOrder = {
    id: "DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
    createdAt: new Date().toISOString(),
    lines: lines.map(({ id, product, variant, quantity, unitPrice }) => ({
      id, name: product.name, variant: describeVariant(variant) || undefined, quantity, unitPrice,
    })),
    delivery: deliveryOption.name + (delivery === "pickup" && pickupLocation ? " · " + pickupLocation.name : ""),
    payment: paymentOption.name,
    totals: basketTotals(lines, deliveryOption.cost),
  };
  save({ ...data, selections: [], orders: [...data.orders, order] });
  dismissShopNotice();
  return { order };
}

export function toggleVehicleComparison(id: string): boolean {
  const data = currentData();
  const selected = data.vehicleComparison.includes(id);
  if (!selected && data.vehicleComparison.length >= 3) {
    notifyShop("Poți compara cel mult trei vehicule. Elimină un model pentru a continua.");
    return false;
  }
  save({ ...data, vehicleComparison: selected ? data.vehicleComparison.filter(item => item !== id) : [...data.vehicleComparison, id] });
  return true;
}
