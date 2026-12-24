import {
  BadRequestException, Body, CallHandler, CanActivate, Controller, ExecutionContext, Get, Headers, Injectable,
  NestInterceptor, Post, Query, ServiceUnavailableException, UploadedFiles, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { finalize } from 'rxjs';
import { validate } from '../../core/validation';
import { localServiceBookingEnabled } from './local-service-booking';
import { WebsiteAccounts, sessionHash } from '../identity/website-account';
import { maxAttachmentBytes, maxAttachments, publicServiceInput, universe } from './public-service-contract';
import { PublicServiceRepository, type ServiceUpload } from './public-service.repository';
import { ServiceCaptcha } from './service-captcha';
import { ServiceRequestCopy } from './service-request-copy';

@Injectable()
export class ServiceRateGuard implements CanActivate {
  constructor(private readonly service: PublicServiceRepository) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ ip?: string }>();
    await this.service.rateLimit('ip:' + (request.ip ?? 'unknown'), 150);
    return true;
  }
}

@Injectable()
export class ServiceUploadCapacity implements NestInterceptor {
  private active = 0;

  intercept(_context: ExecutionContext, next: CallHandler) {
    if (this.active >= 4) throw new ServiceUnavailableException('Serviciul de programări este ocupat. Încearcă din nou.');
    this.active++;
    return next.handle().pipe(finalize(() => { this.active--; }));
  }
}

@Controller('v1/public/workshop/service-requests')
export class PublicServiceController {
  constructor(private readonly service: PublicServiceRepository, private readonly accounts: WebsiteAccounts,
    private readonly captcha: ServiceCaptcha, private readonly copies: ServiceRequestCopy) {}

  @Get('locations')
  locations() { return this.service.locations(); }

  @Get('catalogue')
  catalogue(@Query('universe') value: unknown) { return this.service.catalogue(validate(universe, value)); }

  @Post()
  @UseGuards(ServiceRateGuard)
  @UseInterceptors(ServiceUploadCapacity, FilesInterceptor('attachments', maxAttachments, {
    limits: { files: maxAttachments, fileSize: maxAttachmentBytes, fields: 1, fieldSize: 24000, parts: maxAttachments + 2 },
  }))
  async submit(@Body('payload') raw: unknown, @UploadedFiles() files: ServiceUpload[] | undefined,
    @Headers('idempotency-key') rawKey: unknown, @Headers('authorization') authorization?: string) {
    const key = validate(z.uuid(), rawKey);
    let parsed: unknown;
    try {
      if (typeof raw !== 'string') throw new Error();
      parsed = JSON.parse(raw);
    } catch { throw new BadRequestException('Datele solicitării sunt invalide.'); }

    const input = validate(publicServiceInput, parsed);
    const account = authorization ? await this.accounts.me(sessionHash(authorization)) : null;
    await this.service.rateLimit('phone:' + input.contact.phone.replace(/\D/g, ''), 10);
    if (account) await this.service.rateLimit('account:' + account.id, 15);
    if (!localServiceBookingEnabled() || input.captchaToken !== 'local-development') await this.captcha.verify(input.captchaToken);
    const receipt = await this.service.submit(input, key, files ?? [], account?.id ?? null);
    if (receipt.copyStatus !== 'pending') return receipt;
    return { ...receipt, copyStatus: await this.copies.deliver(receipt.id, receipt.reference) };
  }
}
