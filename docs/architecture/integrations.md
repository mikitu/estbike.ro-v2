# Integrations

SmartBill, supplier catalogues, UniCredit exchange rates, payments, delivery and messaging require verified provider contracts and approved configuration. Adapters own credentials, deadlines and response mapping. Model external IDs separately from canonical IDs. Track correlation identifiers and redact customer data.

```mermaid
flowchart LR
  Record[Approved business document] -. planned .-> Outbox[Outbox record]
  Outbox -.-> Adapter[SmartBill adapter]
  Adapter -. verified contract .-> SmartBill
  Adapter -.-> Result[External reference and sync state]
```
