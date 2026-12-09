# AWS deployment target

The target hosts are estbike.ro, km0.estbike.ro and api.estbike.ro. The NestJS API targets PostgreSQL on Amazon RDS. Use private network access and TLS with server certificate verification. Pass the trusted RDS CA bundle path through `DATABASE_SSL_CA_FILE`. With `ENVIRONMENT=production`, the API and migration process retrieve database credentials from `DATABASE_SECRET_ID` via AWS Secrets Manager using their runtime IAM role. Set `AWS_REGION` and supply `DATABASE_HOST` and `DATABASE_NAME` when the secret omits them. Restart application processes after credential rotation. Swagger and OpenAPI routes are registered only in development. [RDS PostgreSQL TLS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.SSL.html)

Amazon ElastiCache for Valkey is planned for cache and queue workloads. PostgreSQL retains authoritative business records. Select the Valkey client and connectivity options when a concrete workload is integrated. [ElastiCache in-transit encryption](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/in-transit-encryption.html)

Apply the PostgreSQL migrations before enabling traffic. Restrict CORS to configured public origins, validate KM0 sessions server-side, verify restoration from backups, and record remediation procedures per release.
