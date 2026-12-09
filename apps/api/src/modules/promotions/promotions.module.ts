import {
  Body, CanActivate, Controller, ExecutionContext, Get, HttpCode, HttpException,
  Injectable, Module, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { canonicalId, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { PromotionAdministration } from './administration';
import { PromotionCheckout } from './checkout';
import {
  campaignEdit, campaignQuery, campaignState, campaignWrite, cartInput, codeStatus, codeWrite,
  partnerWrite, policyEdit, policyWrite, simulationInput,
} from './contracts';
import { PromotionQuotes } from './quotes';
import { verifiedCustomerExists } from './repository';

@Injectable()
class CartRateGuard implements CanActivate {
  private window = 0;
  private count = 0;
  private readonly byAddress = new Map<string, number>();

  canActivate(context: ExecutionContext) {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== this.window) {
      this.window = now;
      this.count = 0;
      this.byAddress.clear();
    }
    const request = context.switchToHttp().getRequest<{ socket: { remoteAddress?: string } }>();
    const address = request.socket.remoteAddress ?? 'unknown';
    const count = this.byAddress.get(address) ?? 0;
    if (count >= 60 || this.count >= 3_000) {
      context.switchToHttp().getResponse<{ setHeader(name: string, value: number): void }>().setHeader(
        'Retry-After', 60 - Math.floor(Date.now() / 1_000) % 60,
      );
      throw new HttpException('Try again later', 429);
    }
    this.count++;
    this.byAddress.set(address, count + 1);
    return true;
  }
}

@Controller('v1/public/cart')
@UseGuards(CartRateGuard)
class PublicCartController {
  constructor(private readonly quotes: PromotionQuotes) {}

  @Post('calculate')
  @HttpCode(200)
  quote(@Body() body: unknown) {
    return this.quotes.quote(validate(cartInput, body));
  }
}

@Controller('v1/staff/promotions')
@UseGuards(SessionGuard)
class PromotionController {
  constructor(private readonly admin: PromotionAdministration, private readonly quotes: PromotionQuotes, private readonly database: Database) {}

  @Get('campaigns')
  list(@Req() { staff }: SessionRequest, @Query() raw: unknown) {
    requirePermission(staff, 'promotions.read');
    return this.admin.list(validate(campaignQuery, raw));
  }

  @Get('campaigns/:id')
  get(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'promotions.read');
    return this.admin.get(validate(canonicalId, id));
  }

  @Post('campaigns')
  create(@Req() { staff }: SessionRequest, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.manage');
    return this.admin.create(staff.id, validate(campaignWrite, raw));
  }

  @Patch('campaigns/:id')
  revise(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.manage');
    return this.admin.revise(staff.id, validate(canonicalId, id), validate(campaignEdit, raw));
  }

  @Patch('campaigns/:id/state')
  state(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() raw: unknown) {
    const input = validate(campaignState, raw);
    const grant = input.state === 'archived' ? 'promotions.archive' : input.state === 'paused' ? 'promotions.pause' : 'promotions.approve';
    requirePermission(staff, grant);
    return this.admin.changeState(staff.id, validate(canonicalId, id), input);
  }

  @Get('campaigns/:id/codes')
  codes(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Query() raw: unknown) {
    requirePermission(staff, 'promotions.codes');
    return this.admin.codes(validate(canonicalId, id), validate(pageQuery, raw));
  }

  @Post('campaigns/:id/codes')
  addCode(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.codes');
    const input = validate(codeWrite, raw);
    if (input.partnerId) requirePermission(staff, 'promotions.partners');
    if (input.customerId) requirePermission(staff, 'customers.read');
    return this.admin.addCode(staff.id, validate(canonicalId, id), input);
  }

  @Patch('campaigns/:id/codes/:codeId')
  codeStatus(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Param('codeId') codeId: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.codes');
    return this.admin.setCodeStatus(staff.id, validate(canonicalId, id), validate(canonicalId, codeId), validate(codeStatus, raw).active);
  }

  @Get('policies')
  policies(@Req() { staff }: SessionRequest, @Query() raw: unknown) {
    requirePermission(staff, 'promotions.policies');
    return this.admin.policies(validate(pageQuery, raw));
  }

  @Post('policies')
  createPolicy(@Req() { staff }: SessionRequest, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.policies');
    requirePermission(staff, 'promotions.margin');
    return this.admin.createPolicy(staff.id, validate(policyWrite, raw));
  }

  @Patch('policies/:id')
  revisePolicy(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.policies');
    requirePermission(staff, 'promotions.margin');
    return this.admin.revisePolicy(staff.id, validate(canonicalId, id), validate(policyEdit, raw));
  }

  @Get('partners')
  partners(@Req() { staff }: SessionRequest, @Query() raw: unknown) {
    requirePermission(staff, 'promotions.partners');
    return this.admin.partners(validate(pageQuery, raw));
  }

  @Post('partners')
  createPartner(@Req() { staff }: SessionRequest, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.partners');
    return this.admin.createPartner(staff.id, validate(partnerWrite, raw));
  }

  @Get('campaigns/:id/history')
  history(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Query() raw: unknown) {
    requirePermission(staff, 'promotions.audit');
    return this.admin.history(validate(canonicalId, id), validate(pageQuery, raw));
  }

  @Get('campaigns/:id/report')
  campaignReport(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'promotions.analytics');
    return this.admin.report(validate(canonicalId, id), 'campaign');
  }

  @Get('partners/:id/report')
  partnerReport(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'promotions.analytics');
    requirePermission(staff, 'promotions.partners');
    return this.admin.report(validate(canonicalId, id), 'partner');
  }

  @Post('simulate')
  @HttpCode(200)
  async simulate(@Req() { staff }: SessionRequest, @Body() raw: unknown) {
    requirePermission(staff, 'promotions.simulate');
    const { customerId, ...cart } = validate(simulationInput, raw);
    if (customerId) {
      requirePermission(staff, 'customers.read');
      await verifiedCustomerExists(this.database.pool, customerId);
    }
    return this.quotes.quote(cart, customerId);
  }
}

@Module({
  imports: [IdentityModule], providers: [CartRateGuard, PromotionQuotes, PromotionAdministration, PromotionCheckout],
  controllers: [PublicCartController, PromotionController], exports: [PromotionQuotes, PromotionCheckout],
})
export class PromotionsModule {}
