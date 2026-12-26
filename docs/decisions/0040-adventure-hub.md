# 0040 Adventure Hub domain and access evidence

Status: Accepted for the local implementation.

Adventure Hub needs unrelated destination, route and experience lifecycles with common taxonomy and editorial fields. A shared typed editorial identity supports unique kind/slug URLs and reference integrity. Route versions, evidence and session participation are separated from editorial content. Existing catalogue, location, staff, website identity, private assets and audit infrastructure remain authoritative.

PostgreSQL migrations 044, 046 and 047 are additive. The application uses GeoJSON and S3 GPX files because the local database has no PostGIS. Public views enforce current evidence and publication, and the S3 adapter authorises downloads at request time. Staff write transactions serialize capacity and retain audit attribution. Fixtures are excluded from public reads. Existing SNOW and editorial URLs are retained.
