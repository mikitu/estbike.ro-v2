import { staffTokens } from '../../core/config';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';

export type StaffRequest = { headers: { authorization?: string }; staffId: string };

function hash(value: string) {
  return createHash('sha256').update(value).digest();
}

@Injectable()
export class StaffGuard implements CanActivate {
  private readonly credentials: { id: string; digest: Buffer }[];

  constructor() {
    this.credentials = Object.entries(staffTokens()).map(([id, token]) => ({ id, digest: hash(token) }));
  }

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<StaffRequest>();
    const token = request.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
    if (!token) throw new UnauthorizedException();
    const digest = hash(token);
    const credential = this.credentials.find(entry => timingSafeEqual(entry.digest, digest));
    if (!credential) throw new UnauthorizedException();
    request.staffId = credential.id;
    return true;
  }
}
