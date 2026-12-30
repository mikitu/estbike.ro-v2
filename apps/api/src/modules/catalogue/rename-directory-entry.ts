import { ConflictException } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import type { Database } from '../../core/database';
import { commercialWrite } from '../audit/commercial-write';

export const renameInput = z.strictObject({ name: label, expectedName: label });
const tables = { category: 'product_categories', brand: 'product_brands', supplier: 'suppliers' } as const;

export function renameDirectoryEntry(database: Database, actor: string, kind: keyof typeof tables, id: string, input: z.infer<typeof renameInput>) {
  return commercialWrite(database, actor, kind + '.rename', id, async connection => {
    const values: (string | boolean)[] = [id, input.name, input.expectedName];
    const demoScope = kind === 'supplier' ? '' : ' AND (NOT is_demo OR $4::boolean)';
    if (demoScope) values.push(demoContentEnabled());
    const result = await connection.query(
      `UPDATE ${tables[kind]} SET name = $2 WHERE id = $1 AND name = $3${demoScope} RETURNING id`, values);
    if (!result.rowCount) throw new ConflictException('Entry unavailable or name has changed');
    return { id };
  });
}

export const convertBrandInput = z.strictObject({ expectedVersion: z.number().int().positive(), confirm: z.literal(true) });
export const convertCategoryInput = z.strictObject({ expectedName: label, expectedParentId: canonicalId.nullable(), confirm: z.literal(true) });

export function convertDemoEntry(database: Database, actor: string, id: string,
  input: z.infer<typeof convertBrandInput> | z.infer<typeof convertCategoryInput>) {
  const action = 'expectedVersion' in input ? 'catalogue.brand.convertDemo' : 'catalogue.category.convertDemo';
  if (!demoContentEnabled()) throw new ConflictException('Demo entries unavailable');
  return commercialWrite(database, actor, action, id, async connection => {
    const result = 'expectedVersion' in input
      ? await connection.query(
        'UPDATE product_brands SET is_demo=false, version=version+1 WHERE id=$1 AND is_demo AND version=$2',
        [id, input.expectedVersion])
      : await connection.query(`WITH RECURSIVE ancestors AS (
          SELECT id,parent_id,is_demo FROM product_categories WHERE id=$3::uuid
          UNION
          SELECT p.id,p.parent_id,p.is_demo FROM product_categories p JOIN ancestors a ON p.id=a.parent_id
        )
        UPDATE product_categories SET is_demo=false
        WHERE id=$1 AND is_demo AND name=$2 AND parent_id IS NOT DISTINCT FROM $3::uuid
          AND NOT EXISTS (SELECT 1 FROM ancestors WHERE is_demo)`, [id, input.expectedName, input.expectedParentId]);
    if (!result.rowCount) throw new ConflictException('Entry unavailable, modified or has a demo ancestor');
    return { id };
  });
}
