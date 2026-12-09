FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY apps/api/package.json apps/api/package-lock.json ./
RUN npm ci
COPY apps/api/tsconfig.json ./
COPY apps/api/src ./src
RUN npm run build && npm prune --omit=dev
ADD https://truststore.pki.rds.amazonaws.com/eu-north-1/eu-north-1-bundle.pem /app/rds-ca.pem

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV DATABASE_SSL_CA_FILE=/app/rds-ca.pem
COPY --from=build --chown=node:node /app/rds-ca.pem ./rds-ca.pem
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node apps/api/db/*.sql ./db/
USER node
EXPOSE 3002
CMD ["sh", "-c", "node dist/migrate.js && exec node dist/main.js"]
