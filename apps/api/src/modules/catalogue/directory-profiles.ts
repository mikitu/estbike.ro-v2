import { z } from 'zod';
import { label } from '../../core/commercial';
import { renameInput } from './rename-directory-entry';

const httpsUrl = z.url({ protocol: /^https$/ }).max(2000).refine(value => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
});
const uploadedLogo = z.string().max(66000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/).refine(value => {
  const [type, data] = value.split(',');
  if (!data) return false;
  const bytes = Buffer.from(data, 'base64');
  if (type.includes('png')) return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (type.includes('jpeg')) return bytes.subarray(0, 3).toString('hex') === 'ffd8ff';
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
});
export const brandFields = z.strictObject({
  description: z.string().trim().max(4000).nullable().optional(),
  logo: z.union([httpsUrl, uploadedLogo]).nullable().optional(),
});
export const supplierProfile = z.strictObject({
  taxId: z.string().trim().max(40).optional(), contactName: label.optional(),
  email: z.email().max(254).optional(), phone: z.string().trim().max(40).optional(),
  website: httpsUrl.optional(), integration: z.enum(['csv', 'api']).optional(),
  documentationUrl: httpsUrl.optional(), notes: z.string().trim().max(2000).optional(),
});
export const brandUpdate = z.union([renameInput, renameInput.extend({
  ...brandFields.shape, expectedVersion: z.number().int().positive(),
})]);
export const supplierUpdate = z.union([renameInput, renameInput.extend({
  profile: supplierProfile, expectedVersion: z.number().int().positive(),
})]);
