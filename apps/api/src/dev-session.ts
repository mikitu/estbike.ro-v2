import { randomBytes, randomUUID } from 'node:crypto';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { appConfig, databaseUrl, developmentSessionsEnabled } from './core/config';
import { Database } from './core/database';
import { writeAudit } from './modules/audit/audit';
import { tokenHash } from './modules/identity/session.guard';
import { operationsGrants } from './modules/identity/staff-grants';

const roles = {
  operator: operationsGrants,
  viewer: ['locations.read'],
};

async function issueSession() {
  const config = appConfig();
  if (!developmentSessionsEnabled() || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(databaseUrl()).hostname)) {
    throw new Error('Development sessions require a local non-production PostgreSQL instance.');
  }
  const args = z.tuple([z.email().max(254), z.enum(['operator', 'viewer', 'existing']), z.uuid().optional()]).safeParse([
    process.argv[2], process.argv[3], process.argv[4],
  ]);
  if (!args.success) throw new Error('Usage: npm run staff:dev -- <email> <operator|viewer|existing> [locationId]');
  const [email, role, locationId] = args.data;
  if (role === 'existing' && (locationId || process.env.NODE_ENV !== 'development' ||
      process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_TARGET_ENV ||
      config.ENVIRONMENT !== 'development')) {
    throw new Error('Existing staff sessions are for local development without location changes.');
  }
  const token = 'ks_' + randomBytes(32).toString('base64url');
  const database = await Database.create();
  try {
    await database.transaction(async connection => {
      if (role !== 'existing') {
        await connection.query(
          'INSERT INTO staff_accounts (id, email, display_name) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING',
          [randomUUID(), email.toLowerCase(), 'Development staff'],
        );
      }
      const { rows: [account] } = await connection.query<QueryResultRow>(
        'SELECT id, active FROM staff_accounts WHERE email = $1 FOR UPDATE', [email.toLowerCase()],
      );
      if (!account?.active) throw new Error('Development account is missing or inactive.');
      if (role !== 'existing') {
        await connection.query('INSERT INTO staff_roles (code) VALUES ($1) ON CONFLICT DO NOTHING', [role]);
        for (const permission of roles[role]) {
          await connection.query('INSERT INTO staff_role_permissions (role_code, permission) VALUES ($1, $2) ON CONFLICT DO NOTHING', [role, permission]);
        }
        await connection.query('INSERT INTO staff_account_roles (staff_id, role_code) VALUES ($1, $2) ON CONFLICT DO NOTHING', [account.id, role]);
      }
      if (locationId) {
        await connection.query(
          'INSERT INTO staff_location_assignments (staff_id, location_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [account.id, locationId],
        );
      }
      await connection.query(
        `INSERT INTO staff_sessions (token_hash, staff_id, issued_via, expires_at)
         VALUES ($1, $2, 'development', CURRENT_TIMESTAMP + INTERVAL '24 hours')`,
        [tokenHash(token), account.id],
      );
      await writeAudit(connection, account.id, 'identity.development_session', account.id);
    });
    console.log(token);
  } finally {
    await database.onApplicationShutdown();
  }
}

void issueSession().catch(() => {
  console.error('Could not issue a local development session. Check the command arguments and local database setup.');
  process.exitCode = 1;
});
