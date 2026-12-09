import { BadRequestException, ConflictException } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';

export const canonicalId = z.uuid().transform(value => value.toLowerCase());
export const slug = z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const label = z.string().trim().min(1).max(120);
export const description = z.string().trim().min(1).max(4000).optional();
export const attributes = z.record(
  z.string().regex(/^[A-Za-z0-9_.-]{1,64}$/),
  z.union([z.string().max(500), z.number(), z.boolean()]),
).refine(value => Object.keys(value).length <= 50, 'Maximum 50 attributes');

const limit = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100));
const offset = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(2147483647));
export const pageQuery = z.strictObject({ limit: limit.prefault('25'), offset: offset.prefault('0') });
export type PageQuery = z.infer<typeof pageQuery>;

export function page<T extends QueryResultRow>(rows: T[], { limit, offset }: PageQuery) {
  return { items: rows.slice(0, limit), limit, offset, hasMore: rows.length > limit };
}

export function rethrowWrite(error: unknown): never {
  if (error instanceof Error && 'code' in error) {
    if (error.code === '23505') throw new ConflictException('A record with this identifier already exists');
    if (error.code === '23503') throw new BadRequestException('A referenced record does not exist');
  }
  throw error;
}
