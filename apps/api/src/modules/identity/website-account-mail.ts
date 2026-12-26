import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import { sendWebsiteMail, websiteMailConfig } from '../../core/website-mail';

const secretKey = z.string().regex(/^[a-f0-9]{64}$/);

export function websiteAuthConfig(env = process.env) {
  const secret = secretKey.safeParse(env.ESTBIKE_WEB_AUTH_SECRET);
  if (!secret.success) throw new ServiceUnavailableException('Website sign-in is unavailable');
  try {
    return { secret: secret.data, ...websiteMailConfig(env) };
  } catch {
    throw new ServiceUnavailableException('Website sign-in is unavailable');
  }
}

const logger = new Logger('WebsiteAccountMail');

export async function sendWebsiteCode(config: ReturnType<typeof websiteAuthConfig>, email: string, code: string) {
  try {
    await sendWebsiteMail(config, email, 'Codul tău de acces EST BIKE',
      `Codul tău de acces EST BIKE este:\n\n${code}\n\nCodul expiră în 10 minute și poate fi folosit o singură dată. Dacă nu ai cerut acces, poți ignora acest mesaj.`);
  } catch {
    logger.warn('Website sign-in email was not accepted by the relay');
    throw new ServiceUnavailableException('Email delivery is unavailable');
  }
}
