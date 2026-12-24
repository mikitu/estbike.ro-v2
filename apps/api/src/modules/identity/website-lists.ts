import {
  Body, Controller, Get, Headers, HttpCode, HttpException, Injectable, Post, UnauthorizedException,
} from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { sessionHash, WebsiteAccounts } from './website-account';
import { savedListChanges, type SavedListChanges, type SavedLists } from './website-lists-contract';

type SavedRow =
  | { kind: 'vehicle'; payload: SavedLists['vehicles'][number]; item_id: string }
  | { kind: 'kit'; payload: SavedLists['kits'][number]; item_id: string }
  | { kind: 'favorite'; payload: null; item_id: string };

async function snapshot(connection: Pool | PoolClient, accountId: string): Promise<SavedLists> {
  const { rows } = await connection.query<SavedRow>(
    `SELECT kind, item_id, payload FROM website_saved_items WHERE account_id = $1
     ORDER BY updated_at DESC, item_id`, [accountId],
  );
  const lists: SavedLists = { accountId, vehicles: [], favorites: [], kits: [] };
  for (const row of rows) {
    if (row.kind === 'vehicle') lists.vehicles.push(row.payload);
    else if (row.kind === 'kit') lists.kits.push(row.payload);
    else lists.favorites.push(row.item_id);
  }
  return lists;
}

async function apply(connection: PoolClient, accountId: string, change: SavedListChanges['changes'][number]) {
  if (change.kind === 'removeVehicle' || change.kind === 'removeKit' || (change.kind === 'favorite' && !change.saved)) {
    const kind = change.kind === 'removeVehicle' ? 'vehicle' : change.kind === 'removeKit' ? 'kit' : 'favorite';
    await connection.query('DELETE FROM website_saved_items WHERE account_id = $1 AND kind = $2 AND item_id = $3',
      [accountId, kind, change.id]);
    return;
  }
  if (change.kind === 'favorite') {
    await connection.query(
      "INSERT INTO website_saved_items (account_id, kind, item_id) VALUES ($1, 'favorite', $2) ON CONFLICT DO NOTHING",
      [accountId, change.id],
    );
    return;
  }
  const conflict = change.keepExisting ? 'DO NOTHING' : 'DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()';
  await connection.query(
    `INSERT INTO website_saved_items (account_id, kind, item_id, payload) VALUES ($1, $2, $3, $4)
     ON CONFLICT (account_id, kind, item_id) ${conflict}`,
    [accountId, change.kind, change.item.id, JSON.stringify(change.item)],
  );
}

@Injectable()
export class WebsiteLists {
  constructor(private readonly database: Database, private readonly accounts: WebsiteAccounts) {}

  async read(hash: string) {
    const account = await this.accounts.me(hash);
    return snapshot(this.database.pool, account.id);
  }

  async update(hash: string, input: SavedListChanges) {
    return this.database.transaction(async connection => {
      const { rows: [account] } = await connection.query<{ id: string }>(
        `SELECT a.id FROM website_sessions s JOIN website_accounts a ON a.id = s.account_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp()
         FOR UPDATE OF a FOR SHARE OF s`, [hash],
      );
      if (!account || account.id !== input.accountId) throw new UnauthorizedException();
      const receipt = await connection.query(
        `INSERT INTO website_saved_changes (account_id, change_id) VALUES ($1, $2)
         ON CONFLICT DO NOTHING RETURNING change_id`, [account.id, input.changeId],
      );
      if (receipt.rowCount) {
        for (const change of input.changes) await apply(connection, account.id, change);
        await connection.query(
          "DELETE FROM website_saved_changes WHERE account_id = $1 AND applied_at < NOW() - INTERVAL '8 days'", [account.id],
        );
      }
      const lists = await snapshot(connection, account.id);
      if (lists.vehicles.length > 500 || lists.kits.length > 500 || lists.favorites.length > 10_000) {
        throw new HttpException('Saved collection limit exceeded', 409);
      }
      return lists;
    });
  }
}

@Controller('v1/account/saved')
export class WebsiteListsController {
  constructor(private readonly lists: WebsiteLists) {}

  @Get()
  read(@Headers('authorization') credential?: string) {
    return this.lists.read(sessionHash(credential));
  }

  @Post()
  @HttpCode(200)
  update(@Headers('authorization') credential: string | undefined, @Body() body: unknown) {
    return this.lists.update(sessionHash(credential), validate(savedListChanges, body));
  }
}
