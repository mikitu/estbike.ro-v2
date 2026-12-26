import { ForbiddenException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { captchaAction } from './public-service-contract';

@Injectable()
export class ServiceCaptcha {
  async verify(token: string, expectedAction = captchaAction) {
    const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
    const hostnames = (process.env.RECAPTCHA_EXPECTED_HOSTNAMES ?? '').split(',').map(host => host.trim().toLowerCase()).filter(Boolean);
    const threshold = Number(process.env.RECAPTCHA_SCORE_THRESHOLD?.trim() || '0.5');
    if (!secret || !hostnames.length || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new ServiceUnavailableException('Verificarea de securitate nu este disponibilă momentan.');
    }

    let result;
    try {
      const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST', body: new URLSearchParams({ secret, response: token }),
        signal: AbortSignal.timeout(5000), redirect: 'error',
      });
      if (!response.ok) throw new Error();
      result = await response.json();
    } catch {
      throw new ServiceUnavailableException('Verificarea de securitate nu este disponibilă momentan.');
    }

    const age = Date.now() - Date.parse(result?.challenge_ts);
    if (result?.success !== true || result.action !== expectedAction || typeof result.hostname !== 'string'
      || !hostnames.includes(result.hostname.toLowerCase()) || typeof result.score !== 'number'
      || !Number.isFinite(result.score) || result.score < threshold || result.score > 1
      || !Number.isFinite(age) || age < -10000 || age > 120000) {
      throw new ForbiddenException('Verificarea de securitate a eșuat. Încearcă din nou.');
    }
  }
}
