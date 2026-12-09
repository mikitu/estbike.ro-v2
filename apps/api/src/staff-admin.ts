import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Database } from './core/database';
import { writeAudit } from './modules/audit/audit';
import { staffEmail } from './modules/identity/email-login-contract';
import { operationsGrants } from './modules/identity/staff-grants';

const provisioningActor = 'km0-provisioning@system.invalid';

async function manageAdmin() {
  const parsed = z.tuple([z.enum(['enable', 'disable']), staffEmail, z.string().trim().min(1).max(100).optional()])
    .safeParse(process.argv.slice(2));
  if (!parsed.success) {
    console.error('Usage: npm run staff:admin -- enable <email> [name] or npm run staff:admin -- disable <email>');
    process.exitCode = 1;
    return;
  }
  const [action, email, name] = parsed.data;
  if (email === provisioningActor) throw new Error('Reserved system account.');
  const database = await Database.create();
  try {
    await database.transaction(async connection => {
      if (action === 'enable') {
        await connection.query('INSERT INTO staff_accounts(id,email,display_name) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING',
          [randomUUID(), email, name ?? 'Administrator']);
      }
      const { rows: [staff] } = await connection.query<{ id: string; active: boolean }>(
        'SELECT id,active FROM staff_accounts WHERE email=$1 FOR UPDATE', [email],
      );
      if (!staff || action === 'enable' && !staff.active) throw new Error('Account unavailable.');
      if (action === 'enable') {
        await connection.query("INSERT INTO staff_roles(code) VALUES ('admin') ON CONFLICT DO NOTHING");
        await connection.query(`INSERT INTO staff_role_permissions(role_code,permission)
          SELECT 'admin',permission FROM unnest($1::text[]) permission ON CONFLICT DO NOTHING`, [operationsGrants]);
        await connection.query("INSERT INTO staff_account_roles(staff_id,role_code) VALUES ($1,'admin') ON CONFLICT DO NOTHING", [staff.id]);
        await connection.query('UPDATE staff_accounts SET email_login_enabled=true,display_name=COALESCE($2,display_name) WHERE id=$1',
          [staff.id, name ?? null]);
      } else {
        await connection.query('UPDATE staff_accounts SET email_login_enabled=false WHERE id=$1', [staff.id]);
        await connection.query("DELETE FROM staff_account_roles WHERE staff_id=$1 AND role_code='admin'", [staff.id]);
        await connection.query('DELETE FROM staff_email_challenges WHERE staff_id=$1 AND consumed_at IS NULL', [staff.id]);
        await connection.query("UPDATE staff_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE staff_id=$1 AND issued_via='email' AND revoked_at IS NULL", [staff.id]);
      }
      await connection.query(`INSERT INTO staff_accounts(id,email,display_name,active) VALUES ($1,$2,'KM0 provisioning',false)
        ON CONFLICT (email) DO NOTHING`, [randomUUID(), provisioningActor]);
      const { rows: [actor] } = await connection.query<{ id: string }>('SELECT id FROM staff_accounts WHERE email=$1 AND NOT active',
        [provisioningActor]);
      await writeAudit(connection, actor.id, action === 'enable' ? 'identity.admin_provisioned_via_cli' : 'identity.admin_disabled_via_cli', staff.id);
    });
    console.log(action === 'enable' ? 'KM0 administrator enabled.' : 'KM0 administrator disabled.');
  } finally {
    await database.onApplicationShutdown();
  }
}

void manageAdmin().catch(() => {
  console.error('Could not apply the KM0 administrator change. Check the account and database configuration.');
  process.exitCode = 1;
});
