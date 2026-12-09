import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Body, Controller, Headers, HttpCode, Injectable, Logger, Post, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import nodemailer from 'nodemailer';
import type SMTPConnection from 'nodemailer/lib/smtp-connection';
import type { PoolClient } from 'pg';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { emailLoginConfig } from './email-login-config';
import { emailLoginInput, emailVerifyInput } from './email-login-contract';
import { tokenHash } from './session.guard';

const enabledAdmin = `a.active AND a.email_login_enabled AND EXISTS (
  SELECT 1 FROM staff_account_roles r WHERE r.staff_id=a.id AND r.role_code='admin'
)`;
const codeLifetime = 15 * 60;
const verifyAttempts = 5;
type EmailConfig = NonNullable<ReturnType<typeof emailLoginConfig>>;

function smtpFailure(error: unknown, sender: string, recipient: string) {
  if (!(error instanceof Error)) return 'unknown failure';
  const { response, responseCode, code } = error as SMTPConnection.SMTPError;
  const status = typeof responseCode === 'number' && responseCode >= 400 && responseCode <= 599
    ? `SMTP ${responseCode}` : 'no SMTP status';
  if (response && /access denied|not authorized/i.test(response)) {
    const policy = /explicit deny in an? ([\w-]+(?: [\w-]+){0,4} policy)\b/i.exec(response)?.[1];
    const resource = /on resource\s*[: ]?\s*['"]?arn:aws:ses:([a-z0-9-]+):\d{12}:identity\/([^\s'"]+)/i.exec(response);
    const identityName = resource?.[2].replace(/[.>,;)]+$/, '').toLowerCase();
    const identity = identityName === sender ? 'sender email identity'
      : identityName === sender.split('@')[1] ? 'sender domain identity'
      : identityName === recipient ? 'recipient identity'
      : identityName === '*' ? 'wildcard identity' : resource ? 'other identity' : undefined;
    const policyTypes = ['service control policy', 'identity-based policy', 'resource-based policy', 'permissions boundary policy', 'session policy', 'resource control policy'];
    const policyDetail = policy && policyTypes.includes(policy.toLowerCase()) ? `explicit deny in ${policy.toLowerCase()}`
      : /no identity-based policy allows/i.test(response) ? 'no matching identity policy' : undefined;
    return [status, 'send permission denied', policyDetail, identity, resource?.[1]].filter(Boolean).join(', ');
  }
  if (/email address is not verified/i.test(response ?? '')) return `${status}, unverified identity`;
  if (/quota exceeded|throttling/i.test(response ?? '')) return `${status}, sending limit reached`;
  const transportCodes = ['EAUTH', 'ECONNECTION', 'EDNS', 'EENVELOPE', 'EMESSAGE', 'ESOCKET', 'ETIMEDOUT', 'ETLS'];
  return code && transportCodes.includes(code) ? `${status}, ${code}` : status;
}

function emailKey(config: EmailConfig, purpose: string, email: string, code = '') {
  return createHmac('sha256', config.bridgeSecret).update(JSON.stringify([purpose, email, code])).digest('hex');
}

async function reserve(connection: PoolClient, key: string, max: number, seconds: number) {
  const result = await connection.query(
    `INSERT INTO staff_email_login_limits(key, attempts, expires_at)
     VALUES ($1, 1, CURRENT_TIMESTAMP + $3 * INTERVAL '1 second')
     ON CONFLICT (key) DO UPDATE SET
       attempts=CASE WHEN staff_email_login_limits.expires_at <= CURRENT_TIMESTAMP THEN 1 ELSE staff_email_login_limits.attempts + 1 END,
       expires_at=CASE WHEN staff_email_login_limits.expires_at <= CURRENT_TIMESTAMP THEN EXCLUDED.expires_at ELSE staff_email_login_limits.expires_at END
     WHERE staff_email_login_limits.expires_at <= CURRENT_TIMESTAMP OR staff_email_login_limits.attempts < $2
     RETURNING key`, [key, max, seconds],
  );
  return Boolean(result.rowCount);
}

@Injectable()
export class StaffEmailLogin {
  private readonly logger = new Logger(StaffEmailLogin.name);
  constructor(private readonly database: Database) {}

  async start(email: string, config: EmailConfig) {
    const recipient = emailKey(config, 'request', email);
    const delivery = await this.database.transaction(async connection => {
      await connection.query('DELETE FROM staff_email_login_limits WHERE expires_at <= CURRENT_TIMESTAMP');
      if (!await reserve(connection, 'global', 120, 60) || !await reserve(connection, recipient, 1, 60)) return;
      await connection.query('DELETE FROM staff_email_challenges WHERE expires_at <= CURRENT_TIMESTAMP');
      const { rows: [staff] } = await connection.query<{ id: string; email: string }>(
        `SELECT a.id,a.email FROM staff_accounts a WHERE a.email=$1 AND ${enabledAdmin} FOR UPDATE OF a`, [email],
      );
      if (!staff) return;
      for (let attempt = 0; attempt < 4; attempt++) {
        const code = String(randomInt(1_000_000)).padStart(6, '0');
        const hash = emailKey(config, 'code', email, code);
        const inserted = await connection.query(
          `INSERT INTO staff_email_challenges(token_hash,staff_id,expires_at)
           VALUES ($1,$2,clock_timestamp() + $3 * INTERVAL '1 second') ON CONFLICT DO NOTHING`, [hash, staff.id, codeLifetime],
        );
        if (!inserted.rowCount) continue;
        await connection.query(
          `UPDATE staff_email_challenges SET consumed_at=CURRENT_TIMESTAMP
           WHERE staff_id=$1 AND token_hash<>$2 AND consumed_at IS NULL`, [staff.id, hash],
        );
        return { email: staff.email, code, hash };
      }
    });
    if (delivery) setImmediate(() => void this.deliver(delivery, config));
  }

  private async deliver({ email, code, hash }: { email: string; code: string; hash: string }, config: EmailConfig) {
    const mail = nodemailer.createTransport({
      host: config.host, port: config.port, secure: config.secure, requireTLS: config.requireTLS,
      auth: config.auth, connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
      disableFileAccess: true, disableUrlAccess: true,
    });
    try {
      await mail.sendMail({
        from: { name: 'KM0 · EST BIKE', address: config.from }, to: { name: '', address: email },
        subject: 'Codul tău de autentificare în KM0',
        text: `Codul tău de autentificare în KM0 este:\n\n${code}\n\nIntrodu codul în formularul KM0. Expiră în 15 minute și se poate folosi o singură dată. Dacă nu ai cerut acces, poți ignora acest mesaj.`,
      });
      this.logger.log('KM0 sign-in email accepted by SMTP relay');
    } catch (error) {
      this.logger.error(`KM0 sign-in email delivery failed (${smtpFailure(error, config.from, email)})`);
      await this.database.pool.query(
        'UPDATE staff_email_challenges SET consumed_at=CURRENT_TIMESTAMP WHERE token_hash=$1 AND consumed_at IS NULL', [hash],
      ).catch(() => this.logger.error('Could not discard an undelivered KM0 sign-in code'));
    } finally {
      mail.close();
    }
  }

  async verify(email: string, code: string, config: EmailConfig) {
    const hash = emailKey(config, 'code', email, code);
    const attemptsKey = emailKey(config, 'verification', email);
    const session = await this.database.transaction(async connection => {
      if (!await reserve(connection, 'global:verification', 240, 60) ||
          !await reserve(connection, attemptsKey, verifyAttempts, codeLifetime)) return;
      const { rows: [staff] } = await connection.query<{ id: string }>(
        `SELECT a.id FROM staff_accounts a WHERE a.email=$1 AND ${enabledAdmin} FOR UPDATE OF a`, [email],
      );
      if (!staff) return;
      const consumed = await connection.query(
        `UPDATE staff_email_challenges SET consumed_at=CURRENT_TIMESTAMP
         WHERE token_hash=$1 AND staff_id=$2 AND consumed_at IS NULL AND expires_at>clock_timestamp()`, [hash, staff.id],
      );
      if (!consumed.rowCount) return;
      const token = 'ks_' + randomBytes(32).toString('base64url');
      const { rows: [created] } = await connection.query<{ expiresAt: Date }>(
        `INSERT INTO staff_sessions(token_hash,staff_id,issued_via,expires_at)
         VALUES ($1,$2,'email',CURRENT_TIMESTAMP + INTERVAL '24 hours') RETURNING expires_at AS "expiresAt"`, [tokenHash(token), staff.id],
      );
      await connection.query('UPDATE staff_accounts SET email_verified_at=CURRENT_TIMESTAMP WHERE id=$1', [staff.id]);
      await connection.query('DELETE FROM staff_email_login_limits WHERE key=$1', [attemptsKey]);
      await writeAudit(connection, staff.id, 'identity.email_login', staff.id);
      return { token, expiresAt: created.expiresAt.toISOString() };
    });
    if (!session) throw new UnauthorizedException('Invalid or expired sign-in code');
    return session;
  }
}

function authorise(value?: string) {
  const config = emailLoginConfig();
  if (!config) throw new ServiceUnavailableException('Email sign-in is unavailable');
  if (!value || !/^[a-f0-9]{64}$/.test(value) ||
      !timingSafeEqual(Buffer.from(config.bridgeSecret, 'hex'), Buffer.from(value, 'hex'))) throw new UnauthorizedException();
  return config;
}

@Controller('v1/staff/session/email')
export class StaffEmailLoginController {
  constructor(private readonly login: StaffEmailLogin) {}

  @Post('start')
  @HttpCode(202)
  async start(@Headers('x-km0-auth-key') credential: string | undefined, @Body() body: unknown) {
    const config = authorise(credential);
    await this.login.start(validate(emailLoginInput, body).email, config);
    return { accepted: true } as const;
  }

  @Post('verify')
  @HttpCode(200)
  async verify(@Headers('x-km0-auth-key') credential: string | undefined, @Body() body: unknown) {
    const config = authorise(credential);
    const { email, code } = validate(emailVerifyInput, body);
    return this.login.verify(email, code, config);
  }
}
