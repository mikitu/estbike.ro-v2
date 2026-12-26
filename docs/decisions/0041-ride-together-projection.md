# 0041 Ride Together public event projection

Status: Accepted for local implementation

## Context

Ride Together needs occurrence-level ordering, calendar overlap and participation status. Experience detail owns the editorial record. The existing public sessions endpoint shows only upcoming sessions and excludes several calendar states. KM0 already schedules and operates sessions.

## Decision

Add paginated event and experience-detail reads to the Adventure public contract. Project each visible session from its canonical experience and count confirmed attendance with the existing capacity view. Project an undated row for eligible experiences when requested. Retain the existing sessions and enquiry contracts. Use the Bucharest civil date for calendar overlap and a stable experience URL with optional session selection. Use the existing featured flag, organiser, media, destination and product associations.

The existing public publication view still controls production visibility. A query-scoped preview source adds published eligible demo records on loopback local development databases only. Keep demo geometry unavailable as public navigation data and demo pages outside indexing. Enquiries can use the same local gate with the existing CAPTCHA, idempotency, consent and transactional confirmation. The production domain makes no new writes.

## Consequences

There is no database migration or new KM0 workspace. The public detail projection extends organiser description and demonstration classification. Authorization, confirmed capacity and operative status remain server-owned. The local database can show test sessions and fictional editorial records while production uses the established public publication rules.
