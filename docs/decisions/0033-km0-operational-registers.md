# KM0 operational registers

Status: Accepted for internal workflows

KM0 needs working operational registers for stock, imports, pricing, staff, showroom, sales and workshop. The API owns validated commands, session grants, optimistic revision checks and audit. The frontend uses existing KM0 components and generated contracts.

Migrations 023–029 add tables and columns to the existing PostgreSQL schema. Existing catalogue identities, historical price and stock records, and authentication rules remain in place. Historical import decisions are snapshotted on application. Supplier offers remain separate from local physical stock, public selling prices and approved acquisition costs.

An active reservation occupies physical stock in its warehouse. Reservations expire at their recorded time. Consuming a reservation writes a physical movement in the same transaction. Existing physical adjustments share the stock-row lock and respect active holds. A workshop order uses the same reservation ledger.

Commercial amounts use integer minor units. Effective margin uses an explicit net cost and VAT basis in the same currency. Missing inputs yield unknown values. Internal orders, return inspections and workshop approvals preserve references. Payment, invoice, refund and external ledger effects require separate approved integrations.

The exchange-rate registry keeps operator-recorded UniCredit quotations and BNR reference rates separate. Stock reconciliation stores evidence and results from an operator-supplied snapshot, with comparisons on canonical GTIN. Live reconciliation requires company credentials, warehouse mappings and an approved source of truth.

Staff roles supplied by the system are protected. Administrators delegate a subset of their existing domain grants through versioned roles. Provisioning and production email authentication continue through the existing identity workflow. Personal activity and notifications use the authenticated actor or recipient. Global audit uses a separate read grant.
