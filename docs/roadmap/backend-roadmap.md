# Backend roadmap

|Phase|Status|Deliverable|
|---|---|---|
| A · Architecture and governance | Implemented | Repository assessment, governance, module boundaries, ADRs and delivery reporting |
| B · API core | Implemented | Configuration validation, correlation, safe errors, liveness/readiness, OpenAPI and generated types |
| C · Identity and organisation | Partial | Local staff identities, permissions, locations, revocation and audit. Production identity, MFA and email delivery pending. |
| D · Commercial entities | Partial | Staff CRM records, manufacturers, vehicles, variants/listings, categories, products, SKUs and public catalogue. Full editing, attribution and customer account links pending. |
| E · Operational workflows | Partial | Domain intake, sales assignment, workshop confirmation, status history and dashboard counts. Later sales state transitions, resource scheduling and work orders require approved rules. |
| F · Supplier, pricing and inventory | Partial | CSV staging and review, manual rates and rules, price history, audited warehouse adjustments. Approval, catalogue publication, stock reservations and provider synchronisation remain planned. |
| G · Customer capabilities | Partial | Reviewed compatibility implemented. Garage ownership, service history, favourites and saved kits are designed pending customer identity. |
| H · Remaining domains | Deferred | Commerce, CMS, Adventure, Loyalty, media, notifications and advanced reporting boundaries documented. |

## TODO — My Garage în solicitările Service (EST-89)

Fluxul implementat acceptă identificarea canonică și manuală, cu asocierea solicitării unui cont WEB dacă există o sesiune verificată. În pasul „Vehiculul tău”, opțiunea My Garage este indisponibilă. Varianta rezervată `vehicle.method: "garage"` din contractul API este respinsă până când vehiculele garajului au o relație verificabilă cu proprietarul.

- [ ] Expune vehiculele autentificate din registrul My Garage cu ID stabil, proprietar verificat de API și legătură opțională la modelul și configurația canonică. Verifică accesul la vehicul înainte de a accepta `savedVehicleId` și migrează asocierea din câmpul istoric `service_requests.vehicle_id` la o relație canonică atunci când registrul este disponibil.
- [ ] Prezintă vehiculele salvate, starea de garaj gol și autentificarea opțională. La intrarea din fișa unui vehicul, verifică proprietarul și preselectează vehiculul.
- [ ] Permite adăugarea unui vehicul în pasul de identificare, păstrând starea solicitării și atașamentele.
- [ ] Oferă salvarea opțională în My Garage după primirea referinței Service. Fă salvarea repetabilă fără duplicate și păstrează accesul la confirmarea solicitării dacă salvarea eșuează.
