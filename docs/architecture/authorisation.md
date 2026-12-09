# Authorisation

Legacy configured operators share existing request permissions. New staff API routes require a staff session and explicit permissions. Organisation and inventory apply location grants. Workshop and reporting currently require global location access while request-to-location mapping is established. Customer ownership is derived from the authenticated principal and enforced at the API. Public publication checks run on the server. Privileged access defaults to denial and mutations record identity.
