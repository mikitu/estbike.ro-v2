import { z } from 'zod';
import { page, pageQuery } from './commercial';
import type { Database } from './database';
import { validate } from './validation';

const filters = pageQuery.extend({ q: z.string().trim().max(120).regex(/^[^\x00]*$/).default('') });

// Statements use $1 for the search term and $2/$3 for pagination. Domain parameters start at $4.
export async function searchPage(database: Database, query: unknown, statement: string, extra: unknown[] = []) {
  const filter = validate(filters, query);
  const { rows } = await database.pool.query(statement + ' LIMIT $2 OFFSET $3',
    [filter.q, filter.limit + 1, filter.offset, ...extra]);
  return page(rows, filter);
}
