# Business domain boundaries

|Domain|Owns|Collaborators|
|---|---|---|
|Identity|Staff and customer principals, challenges and sessions|Organisation, audit|
|Organisation|Locations and staff assignments|Identity|
|Customers|CRM records and confirmed account links|Identity, audit|
|Vehicles|Manufacturers, models, variants and listings|Publication, compatibility|
|Catalogue|Categories, products and variants with canonical SKUs|Publication, pricing|
|Compatibility|Vehicle-to-product assertions, source evidence and review|Vehicles, catalogue|
|Suppliers|Supplier feeds, staged rows, matching and review decisions|Catalogue, inventory|
|Pricing|Currency rates, rules and historical prices|Catalogue, suppliers|
|Inventory|Per-location stock and append-only movements|Catalogue, organisation|
|Sales|Enquiries, assignment, offer discussions and history|Requests, customers, vehicles|
|Workshop|Intake, appointment confirmation and repair orders|Requests, customers, garage, inventory|
|Commerce|Orders, payments, delivery and returns|Catalogue, inventory, pricing|
|Garage|Customer vehicles, ownership and service history|Customers, vehicles, workshop|
|Kits|Saved configurations made with approved catalogue relationships|Catalogue, compatibility, customers|
|Content|Editorial documents and published website surfaces|Media|
|Adventure|Routes, events, participation and editorial experiences|Content, media, customers|
|Loyalty|Membership, append-only points and reward redemption|Customers, commerce, adventure|
|Integrations|Verified provider adapters, sync status and notifications|Owning business modules|
 
## Workflow maps

Existing offer and workshop requests share a versioned status workflow. Assignment, work orders and publication below are planned.

```mermaid
flowchart TB
 Offer[Offer request] --> History[Versioned request status]
 Service[Appointment request] --> History
 Offer -. planned .-> Assign[Assign to sales] -.-> Follow[Contact and prepare offer]
 Service -. planned .-> Confirm[Confirm workshop slot] -.-> Job[Work order]
 Source[Supplier file] -. planned .-> Stage[Stage and validate] -.-> Review[Review changes] -.-> Publish[Publish approved changes]
 Basket[Basket] -. planned .-> Order[Order snapshot] -.-> Payment[Payment confirmation] -.-> Fulfil[Fulfilment]
 Qualify[Approved qualifying action] -. planned .-> Ledger[Loyalty ledger] -.-> Reward[Reward redemption]
```
