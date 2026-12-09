import type { PoolClient } from 'pg';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { demoContentEnabled } from '../../core/config';
import type { Database } from '../../core/database';
import { writeAudit } from '../audit/audit';
import { canChangeProductSlug, type ProductUrlState } from './product-seo';

export const publicationInput = z.strictObject({ expectedVersion: z.number().int().positive().optional() });
const nullableDate = z.iso.datetime({ offset: true }).nullable();
export const publicationWorkspace = z.object({
  status: z.enum(['draft', 'published', 'unpublished']),
  skuCount: z.number().int().nonnegative(),
  blocker: z.literal('sku_required').nullable(),
  publishedAt: nullableDate,
  firstPublishedAt: nullableDate,
  slugEditable: z.boolean(),
  history: z.array(z.object({
    action: z.enum(['catalogue.product.publish', 'catalogue.product.unpublish']),
    actor: z.string(), at: z.iso.datetime({ offset: true }),
  })).nullable(),
});

export const publicationFields = `p.slug,p.is_demo AS "isDemo",p.published_at AS "publishedAt",
  p.first_published_at AS "firstPublishedAt",
  (SELECT count(*)::integer FROM product_variants v WHERE v.product_id=p.id) AS "skuCount"`;

export type ProductPublication = ProductUrlState & { skuCount: number; version: number };

function blocker(product: ProductPublication) {
  return product.skuCount > 0 ? null : 'sku_required' as const;
}

export function publicationFacts(product: ProductPublication) {
  return {
    status: product.publishedAt ? 'published' : product.firstPublishedAt ? 'unpublished' : 'draft',
    skuCount: product.skuCount,
    blocker: blocker(product),
    slugEditable: canChangeProductSlug(product),
    publishedAt: product.publishedAt,
    firstPublishedAt: product.firstPublishedAt,
  };
}

async function lockProduct(connection: PoolClient, id: string) {
  const locked = await connection.query(
    'SELECT id FROM products WHERE id=$1 AND (NOT is_demo OR $2) FOR UPDATE', [id, demoContentEnabled()],
  );
  if (!locked.rowCount) throw new NotFoundException('Product not found');
  const { rows: [product] } = await connection.query<ProductPublication>(
    `SELECT p.version,${publicationFields} FROM products p WHERE p.id=$1`, [id],
  );
  return product;
}

export async function changePublication(
  database: Database, id: string, actor: string, publish: boolean, expectedVersion?: number,
) {
  return database.transaction(connection => publishWithinTransaction(connection, id, actor, publish, expectedVersion));
}

export async function publishWithinTransaction(connection: PoolClient, id: string, actor: string, publish: boolean, expectedVersion?: number) {
  const product = await lockProduct(connection, id);
  if (expectedVersion !== undefined && product.version !== expectedVersion) throw new ConflictException('Product version changed');
  if (publish && blocker(product)) throw new ConflictException('Add a sellable SKU before publishing');
  if (publish === Boolean(product.publishedAt)) return { id, version: product.version, publishedAt: product.publishedAt };
  const date = publish ? new Date() : null;
  const { rows: [updated] } = await connection.query<{ publishedAt: Date | null; version: number }>(
    `UPDATE products SET published_at=$2,first_published_at=COALESCE(first_published_at,$2),version=version+1
     WHERE id=$1 RETURNING published_at AS "publishedAt",version`, [id, date],
  );
  await writeAudit(connection, actor, publish ? 'catalogue.product.publish' : 'catalogue.product.unpublish', id);
  return { id, ...updated };
}
