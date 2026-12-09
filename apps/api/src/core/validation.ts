import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

export function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException(result.error.issues.map(issue =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    ));
  }
  return result.data;
}

export function requireJson(type?: string) {
  if (type?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new BadRequestException('Send the request body as application/json');
  }
}
