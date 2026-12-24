import { z } from 'zod';

export const websiteEmailInput = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()).transform(email => email.toLowerCase()),
});
export const websiteCodeInput = z.strictObject({
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
});
export const websiteChallenge = z.object({ challengeId: z.uuid() });
export const websiteSession = z.object({
  token: z.string().regex(/^es_[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime(),
});
export const websiteAccount = z.object({
  id: z.uuid(),
  email: z.email(),
});
