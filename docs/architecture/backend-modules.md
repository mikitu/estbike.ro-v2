# Backend modules

Core owns configuration, HTTP, database connection and health. Requests owns legacy intake and the canonical current workflow tables. Identity and organisation own staff lifecycle and locations. Customers, vehicles and catalogue own canonical entities. Sales and workshop own workflows around those entities. Suppliers, pricing and inventory own staging, decisions and movements. Adventure, content, commerce, garage, kits and loyalty consume the owning domains.

```mermaid
flowchart LR
  Api[API] --> Core[Core]
  Api --> Requests[Legacy requests]
  Api -. planned .-> Identity & Catalogue & Sales & Workshop
  Sales -.-> Requests & Catalogue
  Workshop -.-> Requests
```
