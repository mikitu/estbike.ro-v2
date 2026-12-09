# Local development and validation

Follow the [API setup](../../apps/api/README.md). With `ENVIRONMENT=development`, open `/docs` on the API host. The source document is `/openapi.json`. Only development registers these routes. Set `API_DOCS_ENABLED=false` to disable them locally.

Use `npm run typecheck`, `npm run lint`, `npm run build` and `npm test`. The integration suite starts its own HTTP application and creates an ephemeral PostgreSQL database. Generate shared types after editing the OpenAPI document. Set `DEV_STAFF_SESSIONS_ENABLED=true` and use `npm run staff:dev -- developer@example.test operator` only on isolated local infrastructure. This provisions demo access for 24 hours.


The GitHub API validation workflow uses an ephemeral PostgreSQL 16 service. It runs installation, lint, type checking, migrations, HTTP integration tests and checks for drift in the generated contract. It does not run releases or deployment jobs.
