import { z } from 'zod';
import { deploymentEnvironment } from '../../core/config';

const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'];
const settings = z.object({
  KM0_ORIGIN: z.url({ protocol: /^https?$/ }).refine(value => value === new URL(value).origin),
  KM0_AUTH_BRIDGE_SECRET: z.string().regex(/^[a-f0-9]{64}$/),
  KM0_SMTP_HOST: z.string().trim().min(1).max(253),
  KM0_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  KM0_SMTP_FROM: z.email(),
  KM0_SMTP_USER: z.string().min(1).optional(),
  KM0_SMTP_PASSWORD: z.string().min(1).optional(),
});

export function emailLoginConfig(env = process.env) {
  if (env.KM0_EMAIL_LOGIN_ENABLED !== 'true') return;
  const result = settings.safeParse(env);
  if (!result.success) throw new Error('Invalid KM0 email authentication configuration.');
  const { KM0_ORIGIN: origin, KM0_AUTH_BRIDGE_SECRET: bridgeSecret, KM0_SMTP_HOST: host, KM0_SMTP_PORT: port,
    KM0_SMTP_FROM: from, KM0_SMTP_USER: user, KM0_SMTP_PASSWORD: pass } = result.data;
  const production = deploymentEnvironment(env) === 'production' || env.NODE_ENV === 'production';
  const url = new URL(origin);
  const localOrigin = !production && loopback.includes(url.hostname);
  const localRelay = localOrigin && loopback.includes(host);
  if ((!localOrigin && url.protocol !== 'https:') || Boolean(user) !== Boolean(pass) || (!localRelay && !user)) {
    throw new Error('KM0 email authentication requires HTTPS outside loopback development and credentials for remote SMTP.');
  }
  const secure = port === 465;
  return { bridgeSecret, host, port, from, auth: user && pass ? { user, pass } : undefined,
    secure, requireTLS: !localRelay && !secure };
}
