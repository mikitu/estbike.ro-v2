import { ConflictException } from '@nestjs/common';
import { z } from 'zod';
import { label } from '../../core/commercial';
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
