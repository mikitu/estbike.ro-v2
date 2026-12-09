# Promotion & Campaign Engine

## Architecture and scope

The catalogue owns products, variant UUIDs, brand and category relationships, EAN/GTIN and SKU. The Pricing Engine owns appended price records. Cart calculations read the current published variant price in the requested currency. Development can use an explicit demo variant price for demo catalogue entities. Promotions write only their own configuration, revisions, audit and redemption records. The catalogue's `compare_at_minor` metadata acts as the stacking signal when present. An approved public pricing and reference-price workflow is a separate dependency.

The repository has existing pricing, CRM customer records, staff sessions, audit, Adventure Club presentation data and a SmartBill V3 catalogue lookup. WEB currently uses a demo cart and checkout. The API has sales enquiries and workshop intake, with no authoritative order, payment, customer login, tax, returns or invoicing workflow to attach to. The reservation provider is available inside NestJS for those integrations. It is tested against real PostgreSQL.

## Campaign rules

- Campaigns own reusable rules. Codes carry activation windows, optional customer or partner assignments and their own usage limits. The engine normalizes codes to uppercase ASCII and stores their digest, with global uniqueness and a masked staff listing. Generated customer-specific and single-use codes use 144 bits of randomness.
- Campaign edits require the current draft or paused revision. Scheduling and activation require an approval reference and their own grant. Campaign and code windows use UTC instants with inclusive start and exclusive end. Scheduled campaigns automatically become effective at their start time. The frontends can render times in Europe/Bucharest.
- Merchandise inclusions use OR within a dimension and AND across dimensions. Any matching exclusion wins. With an empty merchandise include set, each priced line is a candidate. Category descendants use the canonical taxonomy at calculation time. Customer exclusions override customer inclusion.
- An active, approved commercial policy must cover each discounted line. Brand, product and variant policies accumulate. Any denial wins, and the smallest configured cap applies. Each applicable policy and the campaign must allow stacking with existing public promotions. If an applicable margin floor requires authoritative cost and VAT inputs that are unavailable, that line is blocked. The API never derives a cost from supplier staging or returns acquisition costs or margins to shoppers.
- The thresholds use pre-code merchandise values, priced after existing public reductions. The eligible threshold excludes ineligible lines. The basket threshold includes all merchandise lines. Shipping and gift cards have no independent calculation here. Pricing records currently carry no tax-basis metadata, so thresholds operate on the stored sale price as-is and the response is scoped to merchandise.
- RON and EUR reuse the Pricing Engine's currency vocabulary. A campaign's currency must match the cart currency. Fixed amounts undergo no conversion.
- Percentage discounts round half-up once on the eligible subtotal. Fixed discounts and the optional campaign maximum are capped at the eligible subtotal. Allocation uses largest remainders with UUID tie-breaks. Per-line commercial caps round down, and shares that exceed a line cap remain unapplied. The final discount is the sum of the stored allocations.
- The engine accepts one code per cart. Anonymous checkout can use unrestricted or globally limited codes. Customer-assigned offers and per-customer limits require a stable customer ID supplied by a trusted identity integration. The public endpoint accepts guest context only. Staff simulation can select an existing CRM customer to test a rule without reserving usage.

## Cart and checkout

`POST /v1/public/cart/calculate` validates and applies the submitted code to the returned calculation. Omit the code to remove it, or resubmit after changing any line. The caller stores draft cart contents. Customer-facing outcomes distinguish validity, minimums, currency, stacking and availability without exposing policy details. Customer-specific codes look invalid to other customers and guests. The route has a bounded, in-process rate limiter keyed by direct peer. Multi-instance deployment behind a proxy requires an edge limit configured for verified client addresses.

Trusted order code can call `PromotionQuotes.quote(cart, verifiedCustomerId)` and `PromotionCheckout.reserve({ cart, checkoutKey, verifiedCustomerId, acceptedCalculationId })`. Checkout recalculates even after a prior quote. A changed price, configuration, identity or availability returns `reconfirm` with the latest calculation. The integration must collect confirmation before retrying. A matching calculation without an applicable code returns `no_promotion`. The future order adapter must additionally check shipping, VAT, stock and the final payable total.

A campaign row lock serializes reservations and settlement across API processes. A checkout key is idempotent for the same input, while a conflicting retry is rejected. Live reserves and confirmed use consume available capacity. Holds expire after 15 minutes and stop counting immediately. The order integration confirms after successful payment authorisation or explicit order acceptance for cash on delivery. Failed payment and cancellation before confirmation can release the hold. Expired payment attempts require a new quote and hold. Completed orders retain confirmed usage even after a cancellation or refund under the initial policy. Expired rows may be marked released by the trusted service and are already reported as released.

The confirmed redemption holds the order UUID, campaign name and revision, code and partner identifiers, policy revisions, line prices, quantities, allocations and merchandise totals. A unique order ID prevents duplicate attribution. The order UUID becomes a foreign key when the authoritative order entity exists. Returns derive the paid merchandise amount from original allocations. The tested cumulative minor-unit split returns all original paid cents across successive partial returns. Actual tax adjustments, return quantity locking, payments and credit notes belong to the future return workflow.

## Permissions and historical reporting

Staff grants under `promotions.*` distinguish reading, creating/editing, approving, pausing, archiving, codes, commercial policies, margins, partners, analytics and simulation. Staff operations use the central audit log. Trusted checkout operations also use it with the checkout source and request correlation. Campaign and policy revisions preserve configuration history. Code assignments are captured by their creation event and confirmed partner attribution is audited separately.

Campaign and partner reports count confirmed uses, current holds, and releases including expired holds. Confirmed discounts are summed by currency using persisted allocations. The current counts describe promotion redemptions, with no inferred sales, returns, profit, conversion rate or payable commissions.

## Dependencies and downstream work

| Area | Integration needed |
| --- | --- |
| KM0 | Add the commercial workspace for campaigns, codes, rules, commercial policies, partners, usage, reports and history using the staff contract. Reuse canonical catalogue selectors, and distinguish configured and effective status. |
| WEB | Send variant UUIDs and quantities to calculate on apply, remove and cart updates. Display the merchandise discount and validation outcome. Connect trusted checkout and customer authentication before exposing customer-specific offers or order confirmation. |
| Pricing and tax | Supply authoritative unit cost, acquisition currency and net selling price before allowing discounts with a configured margin floor. Define VAT and shipping in checkout. |
| Adventure Club | Reuse membership and rewards when available through verified customer context. Keep points, rewards and codes separate. |
| Campaign extensions | Universe and supplier targets, segmentation, additional channels, budget, automatic activation, free shipping, multiple codes, gifts and commissions require explicit commercial rules and existing domain dependencies. |
| Accounting | Reconcile original stock identifiers, line allocations, tax bands and document totals using the approved SmartBill company and test environment. |

## SmartBill contract

The public V1 contract documents invoice creation at `POST /invoice/v2`. Its separate discount entries use `isDiscount` and `numberOfItems` to select preceding product lines. A value-based entry uses `discountType: 1` and a negative `discountValue`. Percentage entries use `discountType: 2` and `discountPercentage`. The future adapter must reconcile EST BIKE's exact minor-unit allocation using the applicable `isTaxIncluded`, `taxName` and `taxPercentage` on the document. The documented reversal operation is `POST /invoice/reverse`. Mapping partial refunds and shipping to the approved document fixtures remains an accounting integration dependency. The existing V3 catalogue adapter keeps GTIN matching behind company-specific approval. [SmartBill API reference](https://api.smartbill.ro/)

## Commercial and legal review

Before activation in production, obtain review for broadly advertised codes, personalised offers, reference prices, campaign terms, and manufacturer restrictions under competition rules. Confirm caps, guest policy, payment-hold duration and restoration following refunds with the business owner. General price-reduction announcements may include publicly advertised discount codes. The commercial approval reference records the decision without encoding a legal determination. [European Commission guidance on Article 6a](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A52021XC1229%2806%29)

## Verification

The API suite passed 53 tests on isolated PostgreSQL 14 with UTF-8. Promotion coverage includes checkout repricing, simultaneous claims for the last redemption, repeated checkout requests, failed payments, cancellation, expiration, fixed and percentage allocation, partial-return arithmetic, policy restrictions, permissions, attribution, reporting and audit. API and generated-client type checks, lint, OpenAPI contract generation and the production-mode API build passed. A separate migration check applied 022 over a pre-existing catalogue and verified unchanged IDs, GTIN, SKU, price, customer and historical audit actor. Checkout tests exercised the trusted provider with order UUID fixtures. No SmartBill transaction or real payment was used.
