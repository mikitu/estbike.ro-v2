# Changelog

## Unreleased

- Established the MySQL-backed offer and service request foundation, with status history, staff access, idempotent submission and version checks.
- Recorded platform architecture, controls, compatibility and delivery status.
- Split the API into domain modules and added correlation IDs, readiness, OpenAPI and generated shared client types.
- Added local staff sessions and grants, canonical catalogue and CRM records, sales assignment, workshop confirmation and dashboard counts.
- Added supplier CSV staging, internal pricing history, warehouse movements and reviewed catalogue compatibility.
- Ported the API and migrations to PostgreSQL for AWS and documented the planned ElastiCache for Valkey integration.
- Added production RDS credentials via AWS Secrets Manager and restricted Swagger to development.
- Added deterministic development bootstrap and parity verification from the existing public frontend.
