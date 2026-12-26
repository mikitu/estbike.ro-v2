import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  Body, Controller, Get, Headers, HttpCode, HttpException, Injectable, Post, UnauthorizedException,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { websiteCodeInput, websiteEmailInput } from './website-account-contract';
import { sendWebsiteCode, websiteAuthConfig } from './website-account-mail';
import { tokenHash } from './session.guard';

async function reserve(connection: PoolClient, key: string, max: number, seconds: number) {
  const result = await connection.query(
    `INSERT INTO website_email_limits (key, expires_at) VALUES ($1, NOW() + $3 * INTERVAL '1 second')
     ON CONFLICT (key) DO UPDATE SET
       attempts = CASE WHEN website_email_limits.expires_at <= NOW() THEN 1 ELSE website_email_limits.attempts + 1 END,
       expires_at = CASE WHEN website_email_limits.expires_at <= NOW() THEN EXCLUDED.expires_at ELSE website_email_limits.expires_at END
     WHERE website_email_limits.expires_at <= NOW() OR website_email_limits.attempts < $2`, [key, max, seconds],
  );
  return Boolean(result.rowCount);
}

function digest(secret: string, purpose: string, ...values: string[]) {
  return createHmac('sha256', Buffer.from(secret, 'hex')).update(JSON.stringify([purpose, ...values])).digest('hex');
}

function authorize(credential?: string) {
  const config = websiteAuthConfig();
  if (!credential || !/^[a-f0-9]{64}$/.test(credential)
    || !timingSafeEqual(Buffer.from(config.secret, 'hex'), Buffer.from(credential, 'hex'))) {
    throw new UnauthorizedException();
  }
  return config;
}

export function sessionHash(authorization?: string) {
  const token = /^Bearer (es_[A-Za-z0-9_-]{43})$/.exec(authorization ?? '')?.[1];
  if (!token) throw new UnauthorizedException();
  return tokenHash(token);
}

@Injectable()
export class WebsiteAccounts {
  constructor(private readonly database: Database) {}

  async start(email: string, config: ReturnType<typeof websiteAuthConfig>) {
    const challengeId = randomUUID();
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const hash = digest(config.secret, 'code', challengeId, code);
    const recipient = digest(config.secret, 'recipient', email);
    const allowed = await this.database.transaction(async connection => {
      if (!await reserve(connection, 'global', 90, 60)) return false;
      await connection.query('DELETE FROM website_email_limits WHERE expires_at <= NOW()');
      if (!await reserve(connection, 'minute:' + recipient, 1, 60)
        || !await reserve(connection, 'hour:' + recipient, 5, 3600)) return false;
      await connection.query('DELETE FROM website_email_challenges WHERE expires_at <= NOW()');
      await connection.query('DELETE FROM website_sessions WHERE expires_at <= NOW()');
      await connection.query(
        `INSERT INTO website_email_challenges (id, email, code_hash, expires_at)
         VALUES ($1, $2, $3, NOW() + INTERVAL '10 minutes')
         ON CONFLICT (email) DO UPDATE SET id = EXCLUDED.id, code_hash = EXCLUDED.code_hash,
         expires_at = EXCLUDED.expires_at, attempts = 0`, [challengeId, email, hash],
      );
      return true;
    });
    if (!allowed) throw new HttpException('Please wait before requesting another code', 429);
    try {
      await sendWebsiteCode(config, email, code);
    } catch (error) {
      await this.database.pool.query('DELETE FROM website_email_challenges WHERE id = $1', [challengeId]);
      throw error;
    }
    return { challengeId };
  }

  async verify(challengeId: string, code: string, secret: string) {
    const hash = digest(secret, 'code', challengeId, code);
    const result = await this.database.transaction(async connection => {
      const { rows: [challenge] } = await connection.query<{ email: string; code_hash: string }>(
        `UPDATE website_email_challenges SET attempts = attempts + 1
         WHERE id = $1 AND expires_at > clock_timestamp() AND attempts < 5 RETURNING email, code_hash`, [challengeId],
      );
      if (!challenge || !timingSafeEqual(Buffer.from(challenge.code_hash, 'hex'), Buffer.from(hash, 'hex'))) return;
      await connection.query('DELETE FROM website_email_challenges WHERE id = $1', [challengeId]);
      const { rows: [account] } = await connection.query<{ id: string }>(
        `INSERT INTO website_accounts (id, email) VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING id`, [randomUUID(), challenge.email],
      );
      const token = 'es_' + randomBytes(32).toString('base64url');
      const { rows: [session] } = await connection.query<{ expires_at: Date }>(
        `INSERT INTO website_sessions (token_hash, account_id, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '7 days') RETURNING expires_at`, [tokenHash(token), account.id],
      );
      return { token, expiresAt: session.expires_at.toISOString() };
    });
    if (!result) throw new UnauthorizedException('Invalid or expired sign-in code');
    return result;
  }

  async me(hash: string) {
    const { rows: [account] } = await this.database.pool.query<{ id: string; email: string }>(
      `SELECT a.id, a.email FROM website_sessions s JOIN website_accounts a ON a.id = s.account_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()`, [hash],
    );
    if (!account) throw new UnauthorizedException();
    return account;
  }

  async logout(hash: string) {
    await this.database.pool.query(
      'UPDATE website_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL', [hash],
    );
  }
}

@Controller('v1/account')
export class WebsiteAccountController {
  constructor(private readonly accounts: WebsiteAccounts) {}

  @Post('email/start')
  @HttpCode(202)
  start(@Headers('x-estbike-auth-key') credential: string | undefined, @Body() body: unknown) {
    const config = authorize(credential);
    return this.accounts.start(validate(websiteEmailInput, body).email, config);
  }

  @Post('email/verify')
  @HttpCode(200)
  verify(@Headers('x-estbike-auth-key') credential: string | undefined, @Body() body: unknown) {
    const config = authorize(credential);
    const { challengeId, code } = validate(websiteCodeInput, body);
    return this.accounts.verify(challengeId, code, config.secret);
  }

  @Get('me')
  me(@Headers('authorization') credential?: string) {
    return this.accounts.me(sessionHash(credential));
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Headers('authorization') credential?: string) {
    return this.accounts.logout(sessionHash(credential));
  }
}
