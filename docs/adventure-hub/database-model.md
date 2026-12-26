# Adventure Hub database model

`044_adventure_hub.sql` adds the domain and initial grants. `046_adventure_route_activity.sql` snapshots route activity on each version and invalidates access when the activity changes. `047_adventure_evidence_review.sql` adds attributed evidence withdrawal and excludes withdrawn evidence from current access. The migration runner uses full filenames. A concurrent service migration already uses numeric prefix 044.

```mermaid
erDiagram
  STAFF_ACCOUNTS ||--o{ ADVENTURE_CONTENT : edits
  STAFF_ACCOUNTS ||--o{ ADVENTURE_ORGANISERS : edits
  STAFF_ACCOUNTS ||--o{ ADVENTURE_ROUTE_VERSIONS : approves
  STAFF_ACCOUNTS ||--o{ ADVENTURE_ROUTE_VERIFICATIONS : verifies
  STAFF_ACCOUNTS ||--o{ ADVENTURE_SESSIONS : schedules
  STAFF_ACCOUNTS ||--o{ ADVENTURE_ENQUIRY_NOTES : writes
  STAFF_ACCOUNTS ||--o{ ADVENTURE_PARTICIPATIONS : confirms
  PROMOTION_PARTNERS o|--o{ ADVENTURE_ORGANISERS : references
  ADVENTURE_ORGANISERS o|--o{ ADVENTURE_CONTENT : leads
  ADVENTURE_ORGANISERS ||--o{ ADVENTURE_SUPPORTING_ORGANISERS : supports
  ADVENTURE_CONTENT ||--o{ ADVENTURE_SUPPORTING_ORGANISERS : experience
  ADVENTURE_CONTENT ||--o{ ADVENTURE_UNIVERSES : classifies
  ADVENTURE_UNIVERSES ||--o{ ADVENTURE_DISCIPLINES : qualifies
  ADVENTURE_CONTENT ||--o{ ADVENTURE_LINKS : source
  ADVENTURE_CONTENT ||--o{ ADVENTURE_LINKS : target
  ADVENTURE_CONTENT ||--o{ ADVENTURE_MEDIA : owns
  ADVENTURE_CONTENT ||--o{ ADVENTURE_ROUTE_VERSIONS : route
  ADVENTURE_MEDIA o|--o{ ADVENTURE_ROUTE_VERSIONS : stores_gpx
  ADVENTURE_ROUTE_VERSIONS ||--o{ ADVENTURE_ROUTE_VERIFICATIONS : applies_to
  ADVENTURE_ROUTE_VERSIONS ||--o{ ADVENTURE_ROUTE_RESTRICTIONS : applies_to
  ADVENTURE_MEDIA o|--o{ ADVENTURE_ROUTE_VERIFICATIONS : supports
  ADVENTURE_ROUTE_VERIFICATIONS o|--o{ ADVENTURE_ROUTE_RESTRICTIONS : evidences
  ADVENTURE_CONTENT ||--o{ ADVENTURE_RECOMMENDATIONS : recommends
  PRODUCTS o|--o{ ADVENTURE_RECOMMENDATIONS : product
  PRODUCT_VARIANTS o|--o{ ADVENTURE_RECOMMENDATIONS : sku
  PRODUCT_CATEGORIES o|--o{ ADVENTURE_RECOMMENDATIONS : category
  VEHICLES o|--o{ ADVENTURE_RECOMMENDATIONS : model
  VEHICLE_VARIANTS o|--o{ ADVENTURE_RECOMMENDATIONS : configuration
  ADVENTURE_CONTENT ||--o{ ADVENTURE_SESSIONS : experience
  ADVENTURE_ORGANISERS o|--o{ ADVENTURE_SESSIONS : assigned
  BUSINESS_LOCATIONS o|--o{ ADVENTURE_SESSIONS : hosts
  ADVENTURE_CONTENT o|--o{ ADVENTURE_ENQUIRIES : concerns
  ADVENTURE_SESSIONS o|--o{ ADVENTURE_ENQUIRIES : receives
  WEBSITE_ACCOUNTS o|--o{ ADVENTURE_ENQUIRIES : submits
  CUSTOMERS o|--o{ ADVENTURE_ENQUIRIES : relates
  STAFF_ACCOUNTS o|--o{ ADVENTURE_ENQUIRIES : assigned
  ADVENTURE_ENQUIRIES ||--o{ ADVENTURE_ENQUIRY_NOTES : preserves
  ADVENTURE_ENQUIRIES ||--o| ADVENTURE_PARTICIPATIONS : requests
  ADVENTURE_SESSIONS ||--o{ ADVENTURE_PARTICIPATIONS : capacity
```

`adventure_intake_limits` backs bounded time-window counters. `adventure_route_access` resolves the current version and evidence. `adventure_session_capacity` totals confirmed headcount. `adventure_public_content` controls editorial visibility and excludes development records.

PostgreSQL uses UUID entity keys and composite FKs for kind-specific relations, route version evidence, and session/experience consistency. Routes have immutable numbered GeoJSON MultiLineString revisions and optional private GPX objects. No PostGIS extension is installed locally. The map renders stored coordinates as a track preview. Unknown route lengths, elevations, durations and destination coordinates are absent from the validated JSON details.
