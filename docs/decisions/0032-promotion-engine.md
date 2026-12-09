# Promotion calculation and redemption ownership

**Status** Accepted for development. Commercial and accounting policies require approval before production use.

The web basket is a prototype and needs an authoritative price and promotion calculation. NestJS resolves variant selling prices and approved rules and computes minor-unit allocations. It keeps configuration and order evidence in additive PostgreSQL migration 022. The public quote is read-only and typed through OpenAPI. Existing public pricing, product IDs, GTIN and SKU contracts are preserved.

The trusted checkout provider serializes reservation and settlement by campaign and records idempotency per checkout. The order domain can attach the allocation once it owns verified customers, VAT, stock and payment confirmation. The provider remains internal while those dependencies are missing. The policy gate blocks discounting a line when a configured margin floor lacks a trusted cost and tax basis. [Design and operational gaps](../architecture/promotion-engine.md)
