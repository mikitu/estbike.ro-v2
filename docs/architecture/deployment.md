# AWS deployment target

The target hosts are estbike.ro, km0.estbike.ro and api.estbike.ro. The NestJS API targets PostgreSQL on Amazon RDS. Use private network access and TLS with server certificate verification. Pass the trusted RDS CA bundle path through `DATABASE_SSL_CA_FILE`. With `ENVIRONMENT=production`, the API and migration process retrieve database credentials from `DATABASE_SECRET_ID` via AWS Secrets Manager using their runtime IAM role. Set `AWS_REGION` and supply `DATABASE_HOST` and `DATABASE_NAME` when the secret omits them. Restart application processes after credential rotation. Swagger and OpenAPI routes are registered only in development. [RDS PostgreSQL TLS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.SSL.html)

Amazon ElastiCache for Valkey is planned for cache and queue workloads. PostgreSQL retains authoritative business records. Select the Valkey client and connectivity options when a concrete workload is integrated. [ElastiCache in-transit encryption](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/in-transit-encryption.html)

Apply the PostgreSQL migrations before enabling traffic. Restrict CORS to configured public origins, validate KM0 sessions server-side, verify restoration from backups, and record remediation procedures per release.

## Release EstBike Web prin Vercel și AWS

Proiectul Vercel `estbike-ro` construiește `apps/web` din `main` în mediul Production. `ESTBIKE_API_BASE_URL` conține endpointul HTTPS `ApiEndpoint` al stackului AWS `estbike` din `eu-north-1`. Contul, Adventure Hub și Service apelează NestJS din serverul Next.js. Un preview destinat verificărilor de scriere trebuie configurat separat cu un API și date de test.

1. Configurează `ESTBIKE_WEB_AUTH_SECRET` cu aceeași valoare secretă pe Vercel și în containerul ECS. Configurează în ECS setările `ESTBIKE_WEB_SMTP_*` pentru codurile de autentificare și copiile solicitărilor. Păstrează credențialele SMTP și cheia server-to-server în Secrets Manager și în setările secrete Vercel, după caz. [Configurarea contului WEB](../decisions/0036-website-account.md)
2. Configurează `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` în Vercel pentru Service și Adventure Hub. Configurează în ECS `RECAPTCHA_SECRET_KEY` și `RECAPTCHA_EXPECTED_HOSTNAMES` cu domeniile publice reale. Verifică accesul rolului ECS la prefixele private `workshop/private-service-requests/` și `adventure/` din bucketul media existent. [Configurarea aplicației Service](../decisions/0038-public-service-request.md) · [Politica S3](../../infrastructure/aws-trial/media.yaml)
3. După aprobarea deploy-ului, folosește definiția ECS activă ca bază, aplică migrațiile 041–047 pe RDS și lansează imaginea API din commitul de release. Verifică `GET /health/ready`, `GET /v1/public/adventure/content` și `GET /v1/public/workshop/service-requests/locations`. Confirmă că există locații active și conținut aprobat pentru afișarea publică. [Procedura AWS](../../infrastructure/aws-trial/README.md)
4. După verificarea API-ului, promovează PR-ul spre `main` pentru build-ul Vercel. Verifică site-ul, lista atelierelor și Adventure Hub. Validează autentificarea și trimiterile în mediul de test cu SMTP și CAPTCHA configurate înainte de lansarea publică.

Rutele `/v1/public/website/page` și `/v1/public/website/pages` rămân disponibile în dezvoltare pentru conținutul demonstrativ. Paginile asistate de aceste rute folosesc în producție fallback-urile din frontend.
