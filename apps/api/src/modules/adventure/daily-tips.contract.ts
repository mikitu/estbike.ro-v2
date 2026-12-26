import { z } from 'zod';
import { canonicalId, pageQuery } from '../../core/commercial';
import { universe } from '../vehicles/showroom-contract';

export const category = z.enum(['equipment','maintenance','riding','preparation']);
const state = z.enum(['draft','review','scheduled','published','archived']);
const version = z.int().positive();
export const fields = z.strictObject({
  headline: z.string().trim().min(1).max(100).regex(/^[^\r\n]+$/),
  content: z.string().trim().min(1).max(600),
  universe,
  category,
});
export const edit = fields.extend({ expectedVersion:version });
export const lifecycle = z.strictObject({
  action:z.enum(['submit','return','publish','revise','withdraw']),
  expectedVersion:version,
});
export const schedule = z.strictObject({ date:z.iso.date(), expectedVersion:version });
export const staffQuery = pageQuery.extend({
  q:z.string().trim().min(1).max(100).optional(),
  publication:state.optional(),
});
export const publicQuery = pageQuery.extend({ scope:z.enum(['today']).optional() });

export const publicTip = fields.extend({ id:canonicalId, publishedAt:z.iso.datetime({ offset:true }) });
export const staffTip = fields.extend({
  id:canonicalId,
  version,
  publication:state,
  workingState:z.enum(['draft','review']).nullable(),
  updatedAt:z.iso.datetime({ offset:true }),
  publishedAt:z.iso.datetime({ offset:true }).nullable(),
  publishedVersion:version.nullable(),
  scheduledFor:z.iso.date().nullable(),
  withdrawnAt:z.iso.datetime({ offset:true }).nullable(),
});
const pagination = { limit:z.int().min(1).max(100), offset:z.int().nonnegative(), total:z.int().nonnegative(), hasMore:z.boolean() };
export const publicPage = z.strictObject({
  limit:pagination.limit, offset:pagination.offset, hasMore:pagination.hasMore, items:z.array(publicTip),
});
export const staffPage = z.strictObject({ ...pagination, items:z.array(staffTip) });
