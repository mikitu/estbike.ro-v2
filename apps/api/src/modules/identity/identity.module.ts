import { WebsitePreparations } from './website-preparations';
import { Controller, Get, HttpCode, Module, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Database } from '../../core/database';
import { writeAudit } from '../audit/audit';
import { SessionGuard, type SessionRequest } from './session.guard';
import { StaffEmailLogin, StaffEmailLoginController } from './email-login';
import { WebsiteAccountController, WebsiteAccounts } from './website-account';
import { WebsiteLists, WebsiteListsController } from './website-lists';
import { emailLoginConfig } from './email-login-config';

@Controller('v1/staff')
@UseGuards(SessionGuard)
class StaffSessionController {
  constructor(private readonly database: Database) {}

  @Get('me')
  me(@Req() request: SessionRequest) {
    return request.staff;
  }

  @Post('session/local-login')
  @HttpCode(200)
  async localLogin(@Req() request: SessionRequest) {
    return this.database.transaction(async connection => {
      const { rows: [row] } = await connection.query<{ expiresAt: Date }>(
        `UPDATE staff_sessions SET expires_at = CURRENT_TIMESTAMP + INTERVAL '24 hours'
         WHERE token_hash = $1 AND issued_via = 'development'
           AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP
         RETURNING expires_at AS "expiresAt"`, [request.sessionHash],
      );
      if (!row) throw new UnauthorizedException();
      await writeAudit(connection, request.staff.id, 'identity.local_login', request.staff.id);
      return { expiresAt: row.expiresAt.toISOString() };
    });
  }

  @Post('session/logout')
  @HttpCode(204)
  async logout(@Req() request: SessionRequest) {
    await this.database.transaction(async connection => {
      const result = await connection.query(
        'UPDATE staff_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = $1 AND revoked_at IS NULL',
        [request.sessionHash],
      );
      if (result.rowCount) await writeAudit(connection, request.staff.id, 'identity.logout', request.staff.id);
    });
  }
}

@Module({ controllers: [WebsitePreparations, StaffSessionController, StaffEmailLoginController, WebsiteAccountController, WebsiteListsController], providers: [SessionGuard, StaffEmailLogin, WebsiteAccounts, WebsiteLists], exports: [SessionGuard, WebsiteAccounts] })
export class IdentityModule {
  constructor() {
    emailLoginConfig();
  }
}
