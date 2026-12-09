import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { readFile } from 'node:fs/promises';
import type { PoolConfig } from 'pg';
import { z } from 'zod';
import { databaseUrl, deploymentEnvironment } from './config';

const nonempty = z.string().trim().min(1);
const port = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().min(1).max(65535));
const credentials = z.object({
  engine: z.enum(['postgres', 'postgresql']).optional(),
  username: nonempty,
  password: z.string().min(1),
  host: nonempty.optional(),
  port: port.optional(),
  dbname: nonempty.optional(),
});
const rdsEndpoint = z.object({
  host: z.hostname(),
  port: port.default(5432),
  database: nonempty,
});

async function readAwsSecret(id: string): Promise<string | undefined> {
  const client = new SecretsManagerClient({});
  try {
    const result = await client.send(new GetSecretValueCommand({ SecretId: id }),
      { abortSignal: AbortSignal.timeout(10000) });
    return result.SecretString;
  } finally {
    client.destroy();
  }
}

export async function databaseOptions(
  env = process.env,
  readSecret = readAwsSecret,
): Promise<PoolConfig> {
  const production = deploymentEnvironment(env) === 'production';
  const caPath = env.DATABASE_SSL_CA_FILE?.trim();
  const ca = caPath && await readFile(caPath, 'utf8').catch(() => {
    throw new Error('Could not read the TLS certificate in DATABASE_SSL_CA_FILE.');
  });
  if (!production) {
    const connectionString = databaseUrl(env);
    const url = new URL(connectionString);
    if (ca && ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'ssl'].some(key => url.searchParams.has(key))) {
      throw new Error('Use DATABASE_SSL_CA_FILE without SSL options in DATABASE_URL.');
    }
    return {
      connectionString,
      ...(ca && { ssl: { ca, rejectUnauthorized: true } }),
    };
  }

  const secretId = env.DATABASE_SECRET_ID?.trim();
  if (!secretId) throw new Error('Set DATABASE_SECRET_ID for ENVIRONMENT=production.');
  let value;
  try {
    value = await readSecret(secretId);
  } catch {
    throw new Error('Could not read the database secret from AWS Secrets Manager.');
  }
  let json: unknown;
  try {
    json = JSON.parse(value ?? '');
  } catch {
    throw new Error('The database secret must be a JSON SecretString.');
  }
  const secret = credentials.safeParse(json);
  if (!secret.success) {
    throw new Error('The database secret must contain valid PostgreSQL credentials and connection fields.');
  }
  const endpoint = rdsEndpoint.safeParse({
    host: env.DATABASE_HOST ?? secret.data.host,
    port: env.DATABASE_PORT ?? secret.data.port,
    database: env.DATABASE_NAME ?? secret.data.dbname,
  });
  if (!endpoint.success) {
    throw new Error('Provide a PostgreSQL host, database name and valid port in the secret or DATABASE_HOST, DATABASE_NAME and DATABASE_PORT.');
  }
  return {
    ...endpoint.data,
    user: secret.data.username,
    password: secret.data.password,
    ssl: { ...(ca && { ca }), rejectUnauthorized: true },
  };
}
