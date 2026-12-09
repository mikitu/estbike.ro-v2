import type { Configuration, Outcome, Policy, Target } from './contracts';

export interface PricedLine {
  variantId: string;
  productId: string;
  brandId: string | null;
  categoryIds: string[];
  priceId: string | null;
  unitMinor: string;
  publicPromotion: boolean;
  quantity: number;
}

export interface ApplicablePolicy extends Policy {
  id: string;
  version: number;
}

const basis = 10_000n;
const min = (left: bigint, right: bigint) => left < right ? left : right;

export function validAt(window: { startsAt?: string | null; endsAt?: string | null }, now: Date) {
  return (!window.startsAt || Date.parse(window.startsAt) <= +now)
    && (!window.endsAt || Date.parse(window.endsAt) > +now);
}

function matches(target: Target, line: PricedLine) {
  switch (target.kind) {
    case 'product': return target.id === line.productId;
    case 'brand': return target.id === line.brandId;
    case 'category': return target.descendants ? line.categoryIds.includes(target.id) : line.categoryIds[0] === target.id;
    case 'variant': return target.id === line.variantId;
    case 'customer': return false;
  }
}

export function eligibleCustomer(config: Configuration, customerId: string | undefined) {
  const targets = config.targets.filter(target => target.kind === 'customer');
  if (config.customerMode === 'verified' && !customerId) return false;
  if (targets.some(target => target.mode === 'exclude' && target.id === customerId)) return false;
  const includes = targets.filter(target => target.mode === 'include');
  return !includes.length || includes.some(target => target.id === customerId);
}

function eligibleLine(config: Configuration, line: PricedLine) {
  const targets = config.targets.filter(target => target.kind !== 'customer');
  if (targets.some(target => target.mode === 'exclude' && matches(target, line))) return false;
  const includes = targets.filter(target => target.mode === 'include');
  return [...new Set(includes.map(target => target.kind))]
    .every(kind => includes.some(target => target.kind === kind && matches(target, line)));
}

function assess(config: Configuration, line: PricedLine, policies: ApplicablePolicy[]) {
  if (!eligibleLine(config, line)) return { capacityBps: 0, stackingConflict: false };
  const relevant = policies.filter(policy => matches({ kind: policy.scope, id: policy.targetId, mode: 'include' }, line));
  // An explicit approval is required. Applicable restrictions accumulate and a margin
  // constraint remains closed until a canonical tax and cost resolver is available.
  if (!relevant.length || relevant.some(policy => !policy.allowCode || policy.minimumGrossMarginBasisPoints !== undefined)) {
    return { capacityBps: 0, stackingConflict: false };
  }
  if (line.publicPromotion && (!config.allowPublicPromotion || relevant.some(policy => !policy.allowPublicPromotion))) {
    return { capacityBps: 0, stackingConflict: true };
  }
  return { capacityBps: Math.min(10_000, ...relevant.map(policy => policy.maximumBasisPoints ?? 10_000)), stackingConflict: false };
}

export function calculate(lines: PricedLine[], config?: Configuration, policies: ApplicablePolicy[] = [], rejection?: Outcome) {
  const assessed = lines.map(line => {
    const subtotal = BigInt(line.unitMinor) * BigInt(line.quantity);
    const { capacityBps, stackingConflict } = config && !rejection
      ? assess(config, line, policies) : { capacityBps: 0, stackingConflict: false };
    return { line, subtotal, eligible: capacityBps > 0 && subtotal > 0n, stackingConflict,
      allocation: 0n, remainder: 0n, cap: subtotal * BigInt(capacityBps) / basis };
  });
  const subtotal = assessed.reduce((sum, line) => sum + line.subtotal, 0n);
  const eligible = assessed.filter(line => line.eligible);
  const eligibleTotal = eligible.reduce((sum, line) => sum + line.subtotal, 0n);
  let outcome: Outcome = rejection ?? 'no_code';
  if (config && !rejection) {
    if (!eligible.length) outcome = assessed.some(line => line.stackingConflict) ? 'public_promotion_conflict' : 'no_eligible_products';
    else if (subtotal < BigInt(config.minimumBasketMinor ?? 0) || eligibleTotal < BigInt(config.minimumEligibleMinor ?? 0)
      || eligible.reduce((sum, item) => sum + item.line.quantity, 0) < (config.minimumEligibleQuantity ?? 0)) outcome = 'minimum_not_reached';
    else {
      const requested = config.discount.type === 'fixed' ? BigInt(config.discount.amountMinor)
        : (eligibleTotal * BigInt(config.discount.basisPoints) + basis / 2n) / basis;
      const capped = min(requested, eligibleTotal);
      const discount = config.maximumDiscountMinor ? min(capped, BigInt(config.maximumDiscountMinor)) : capped;
      let outstanding = discount;
      for (const item of eligible) {
        const share = discount * item.subtotal;
        const floor = share / eligibleTotal;
        item.allocation = min(floor, item.cap);
        item.remainder = share % eligibleTotal;
        outstanding -= floor;
      }
      // Largest remainder with a stable UUID tie-break. A restricted share is left unapplied.
      eligible.sort((left, right) => left.remainder === right.remainder
        ? (left.line.variantId < right.line.variantId ? -1 : 1) : left.remainder > right.remainder ? -1 : 1);
      for (const item of eligible) {
        if (!outstanding) break;
        if (item.allocation < item.cap) item.allocation++;
        outstanding--;
      }
      outcome = assessed.some(line => line.allocation > 0n) ? 'accepted' : 'no_eligible_products';
    }
  }
  const totalDiscount = assessed.reduce((sum, line) => sum + line.allocation, 0n);
  return {
    outcome, subtotalMinor: subtotal.toString(), discountMinor: totalDiscount.toString(),
    merchandiseTotalMinor: (subtotal - totalDiscount).toString(),
    lines: assessed.map(({ line, subtotal, allocation, eligible }) => ({
      variantId: line.variantId, quantity: line.quantity, unitMinor: line.unitMinor,
      subtotalMinor: subtotal.toString(), discountMinor: allocation.toString(),
      totalMinor: (subtotal - allocation).toString(), eligible,
    })),
  };
}

export function refundMerchandise(line: { quantity: number; totalMinor: string }, alreadyReturned: number, quantity: number) {
  if (!Number.isInteger(alreadyReturned) || !Number.isInteger(quantity) || alreadyReturned < 0
    || quantity < 1 || alreadyReturned + quantity > line.quantity) throw new RangeError('Invalid return quantity');
  const net = BigInt(line.totalMinor);
  const ordered = BigInt(line.quantity);
  return (net * BigInt(alreadyReturned + quantity) / ordered - net * BigInt(alreadyReturned) / ordered).toString();
}
