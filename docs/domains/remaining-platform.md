# Future platform delivery

|Capability|Implementation dependency and next boundary|
|---|---|
| Commerce, payments and returns | Build order snapshots from the canonical SKU, approved price and stock reservation. Select payment and delivery providers, then verify webhook identity, event replay and idempotency. Keep payment status and fulfilment status distinct. |
| CMS and media | Establish drafts, review and publication with scoped editorial grants. Store document and image metadata and ownership in PostgreSQL. Use approved object storage with validated MIME, size and access. |
| Adventure Hub, Map and Ride Together | Model editorial articles, routes with reviewed GPX metadata and events with participant limits. Connect published media, verified identities and explicit consent. Event eligibility remains a business decision. |
| Adventure Club and loyalty | Record append-only points per qualifying action. Approve accrual, expiry, redemption and reversal rules. Protect the ledger against duplicate source events. |
| Notifications | Add an outbox once providers and consent policy are approved. Test delivery through a local fake provider first. |
| Reports | Derive aggregates from owning domains with authorisation and time scope. Keep raw customer information and confidential margins out of general dashboards. |
