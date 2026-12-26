import { ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { deploymentEnvironment } from './config';

const settings = z.object({
  ESTBIKE_WEB_SMTP_HOST: z.string().trim().min(1).max(253),
  ESTBIKE_WEB_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  ESTBIKE_WEB_SMTP_FROM: z.email(),
  ESTBIKE_WEB_SMTP_USER: z.string().min(1).optional(),
  ESTBIKE_WEB_SMTP_PASSWORD: z.string().min(1).optional(),
});

export function websiteMailConfig(env = process.env) {
  const parsed = settings.safeParse(env);
  if (!parsed.success) throw new ServiceUnavailableException('Email delivery is unavailable');
  const { ESTBIKE_WEB_SMTP_HOST: host, ESTBIKE_WEB_SMTP_PORT: port, ESTBIKE_WEB_SMTP_FROM: from,
    ESTBIKE_WEB_SMTP_USER: user, ESTBIKE_WEB_SMTP_PASSWORD: pass } = parsed.data;
  const localRelay = env.NODE_ENV !== 'production' && deploymentEnvironment(env) === 'development'
    && ['localhost', '127.0.0.1', '::1'].includes(host);
  if (Boolean(user) !== Boolean(pass) || (!localRelay && !user)) {
    throw new ServiceUnavailableException('Email delivery is unavailable');
  }
  const secure = port === 465;
  return { from, localRelay, transport: { host, port, secure, requireTLS: !localRelay && !secure,
    auth: user && pass ? { user, pass } : undefined } };
}

export async function sendWebsiteMail(config: ReturnType<typeof websiteMailConfig>, to: string, subject: string, text: string) {
  const mail = nodemailer.createTransport({
    ...config.transport, connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 5000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  try {
    const delivery = await mail.sendMail({ from: { name: 'EST BIKE', address: config.from }, to: { name: '', address: to }, subject, text });
    if (!delivery.accepted.length) throw new Error('Recipient rejected');
  } finally {
    mail.close();
  }
}
