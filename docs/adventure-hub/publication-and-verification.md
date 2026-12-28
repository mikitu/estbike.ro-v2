# Publication and verification

The editorial lifecycle is draft → review → published. Archival retains the record and restores through draft. Editing any published editorial record returns it to review. Destination publication does not require a route. A route or experience requires a destination link. The readiness queue reports missing relationships, operational data, route verification issues and unresolved editorial asset rights.

Before first publication, a canonical destination needs an attached hero photograph with cleared rights. KM0 flags missing covers in the readiness queue and on the record. A previously published destination keeps its visibility and can be republished under the existing rules while its cover is prepared. Any pending or restricted attached editorial media still uses the existing rights review.

The discovery implementation supports published editorial route and experience concepts with canonical identities. See [Adventure authoring](adventure-authoring.md) for their classification and [content import](content-import.md) for owner approval and local validation. The route access and participation requirements below govern operational eligibility.

## Route access

Each GPX upload is parsed as track segments or route points after file size, XML declaration and coordinate validation. The API blocks DTD and entity definitions. The newest version must be approved explicitly. Evidence references a specific version and expires at a specified date. Changing the route activity invalidates the previous version's approval for public access. Conflicting valid evidence, active restrictions, a missing approval or expired evidence prevent public delivery of the route, geometry and GPX. Evidence may be withdrawn with attribution and reason.

Restrictions can describe the relevant activity, segment, dates and recurring seasonal rule. An applicable bounded window blocks public access. A recurring rule is stored for review and conservatively blocks during its outer window. Current safety, weather and snow conditions are distinct from a verified access decision.

## Organised experiences and capacity

An experience requires an organiser whose relationship is active and verified. Interest mode supports an experience with no dates. Participation mode requires eligibility, safety and cancellation details and an active operating state. A session must be open, eligible and within its registration window at intake. Public availability is derived from confirmed participation only.

Confirmation serialises capacity changes using the session row lock and rechecks capacity in the transaction. Cancellation releases capacity, and session cancellation cancels confirmed participation. Attendance is recorded only on completed sessions. Enquiries and participation decisions remain separate records. Intake sends no notifications or payments.
