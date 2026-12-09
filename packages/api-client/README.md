# Shared API client

Use the public entry for intake and the server entry in the KM0 Next.js server after validating the operator's session. Never import the server entry in a client component. The API owns credentials and permissions. The client supports cancellation, a request deadline, correlation IDs, and optional idempotency keys. A caller can retry a submission using its original key. The client does not retry automatically.

The public and KM0 demos currently run independently of this client.
