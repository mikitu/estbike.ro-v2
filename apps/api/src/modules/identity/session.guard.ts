import { createHash } from 'node:crypto';
import { ForbiddenException, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { developmentSessionsEnabled } from '../../core/config';
import { Database } from '../../core/database';

interface Account extends QueryResultRow {
  id: string;
  email: string;
  display_name: string;
  permissions: string[];
  roles: string[];
}

export type StaffPrincipal = { id: string; email: string; name: string; permissions: string[]; roles: string[] };
export type SessionRequest = {
  headers: { authorization?: string };
  staff: StaffPrincipal;
  sessionHash: string;
};

export function tokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function requirePermission(staff: StaffPrincipal, permission: string) {
  if (!staff.permissions.includes(permission)) throw new ForbiddenException('Permission required');
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly database: Database) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const token = request.headers.authorization?.match(/^Bearer (ks_[A-Za-z0-9_-]{43})$/i)?.[1];
    const emailEnabled = process.env.KM0_EMAIL_LOGIN_ENABLED === 'true';
    const developmentEnabled = developmentSessionsEnabled();
    if (!token || !emailEnabled && !developmentEnabled) throw new UnauthorizedException();
    const hash = tokenHash(token);
    const { rows: [account] } = await this.database.pool.query<Account>(
      `SELECT a.id, a.email, a.display_name, COALESCE((
         SELECT jsonb_agg(p.permission) FROM staff_account_roles ar
         JOIN staff_role_permissions p ON p.role_code = ar.role_code WHERE ar.staff_id = a.id
       ), '[]'::jsonb) AS permissions,
       ARRAY(SELECT r.role_code FROM staff_account_roles r WHERE r.staff_id=a.id ORDER BY r.role_code) AS roles
       FROM staff_sessions s JOIN staff_accounts a ON a.id = s.staff_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP
         AND a.active AND (
           ($2 AND s.issued_via='development') OR
           ($3 AND s.issued_via='email' AND a.email_login_enabled AND a.email_verified_at IS NOT NULL AND
             EXISTS (SELECT 1 FROM staff_account_roles r WHERE r.staff_id=a.id AND r.role_code='admin'))
         )`, [hash, developmentEnabled, emailEnabled],
    );
    if (!account) throw new UnauthorizedException();
    request.sessionHash = hash;
    request.staff = {
      id: account.id, name: account.display_name, email: account.email, permissions: [...new Set(account.permissions)].sort(), roles: account.roles,
    };
    return true;
  }
}
