import { z } from 'zod';

const origin = z.url({ protocol: /^https?$/ }).refine(value => new URL(value).origin === value);
const environment = z.enum(['development', 'test', 'production']).default('development');
const env = z.object({
  ENVIRONMENT: environment,
  NODE_ENV: environment,
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3002),
  PUBLIC_ORIGINS: z.string().default('').transform(value => value.split(',').map(item => item.trim()).filter(Boolean))
    .pipe(z.array(origin)),
  DEV_STAFF_SESSIONS_ENABLED: z.enum(['true', 'false']).default('false'),
  AWS_DEMO_CATALOGUE_ENABLED: z.enum(['true', 'false']).default('false'),
  ESTBIKE_PUBLIC_SITE_ORIGIN: z.enum(['https://estbike.ro', 'https://www.estbike.ro']).default('https://estbike.ro'),
  API_DOCS_ENABLED: z.enum(['true', 'false']).default('true'),
  LOG_LEVEL: z.enum(['info', 'error', 'silent']).default('info'),
});

export function deploymentEnvironment(source = process.env) {
  const result = environment.safeParse(source.ENVIRONMENT ?? source.NODE_ENV);
  if (!result.success) throw new Error('ENVIRONMENT must be development, test or production.');
  return result.data;
}

export function appConfig() {
  const result = env.safeParse({ ...process.env, ENVIRONMENT: deploymentEnvironment() });
  if (!result.success) {
    throw new Error('Invalid environment settings: ' + result.error.issues.map(issue => issue.path.join('.')).join(', '));
  }
  return result.data;
}

export function databaseUrl(source = process.env) {
  const value = source.DATABASE_URL;
  const result = z.url({ protocol: /^postgres(?:ql)?$/ }).safeParse(value);
  if (!result.success || !new URL(result.data).hostname || new URL(result.data).pathname.length < 2) {
    throw new Error('Set DATABASE_URL to a postgresql:// URL with a database name.');
  }
  return result.data;
}

export function staffTokens() {
  let configured: unknown;
  try {
    configured = JSON.parse(process.env.STAFF_TOKENS ?? '{}');
  } catch {
    throw new Error('STAFF_TOKENS must contain valid JSON.');
  }
  const result = z.record(z.string().regex(/^[a-zA-Z0-9._@-]{1,100}$/), z.string().regex(/^[a-f0-9]{64}$/))
    .safeParse(configured);
  if (!result.success || new Set(Object.values(result.data)).size !== Object.keys(result.data).length) {
    throw new Error('STAFF_TOKENS must map valid operator IDs to distinct 64-character hex secrets.');
  }
  return result.data;
}

export function developmentSessionsEnabled() {
  return process.env.DEV_STAFF_SESSIONS_ENABLED === 'true'
    && deploymentEnvironment() !== 'production' && process.env.NODE_ENV !== 'production';
}

export function developmentDemoContentEnabled() {
  return deploymentEnvironment() === 'development' && process.env.NODE_ENV !== 'production';
}

export function demoContentEnabled() {
  return developmentDemoContentEnabled() || awsDemoCatalogueEnabled();
}

export function awsDemoCatalogueEnabled() {
  return deploymentEnvironment() === 'production' && process.env.AWS_DEMO_CATALOGUE_ENABLED === 'true';
}

export function localDemoDatabaseEnabled() {
  if (process.env.ENVIRONMENT !== 'development' || !developmentDemoContentEnabled() || !process.env.DATABASE_URL) return false;
  const url = URL.parse(process.env.DATABASE_URL);
  return Boolean(url && ['postgres:', 'postgresql:'].includes(url.protocol)
    && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) && /^\/[a-z0-9_]+_local$/.test(url.pathname)
    && !url.search && !url.hash);
}

export function adventureWebDemoEnabled() {
  return process.env.ADVENTURE_WEB_DEMO_ENABLED === 'true'
    && !process.env.VERCEL && !process.env.VERCEL_ENV && !process.env.VERCEL_TARGET_ENV
    && ['127.0.0.1','localhost','::1'].includes(process.env.HOST ?? '127.0.0.1')
    && localDemoDatabaseEnabled()
    && URL.parse(process.env.DATABASE_URL ?? '')?.pathname === '/km0_demo_local';
}


export function publishedEditorialDemoEnabled() {
  return localDemoDatabaseEnabled() ||
    (deploymentEnvironment() === 'production' && process.env.ADVENTURE_PUBLISHED_EDITORIAL_DEMO_ENABLED === 'true');
}
