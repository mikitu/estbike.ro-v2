import { z } from 'zod';

export const staffEmail = z.string().trim().max(254).pipe(z.email()).transform(value => value.toLowerCase());
export const emailLoginInput = z.strictObject({ email: staffEmail });
export const emailVerifyInput = z.strictObject({ email: staffEmail, code: z.string().regex(/^[0-9]{6}$/) });
export const emailLoginAccepted = z.object({ accepted: z.literal(true) });
export const emailVerifiedSession = z.object({
  token: z.string().regex(/^ks_[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime({ offset: true }),
});
