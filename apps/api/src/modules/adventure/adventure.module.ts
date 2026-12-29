import { Body, Controller, Get, Header, Headers, Module, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { canonicalId, slug } from '../../core/commercial';
import { validate } from '../../core/validation';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { WebsiteAccounts, sessionHash } from '../identity/website-account';
import { universe } from '../vehicles/showroom-contract';
import { ServiceCaptcha } from '../workshop/service-captcha';
import { editorialControllers } from './editorial.controller';
import { AdventureEditorial } from './editorial.repository';
import { dailyTipsControllers } from './daily-tips.controller';
import { DailyTips } from './daily-tips.repository';
import { AdventureAssets } from './assets';
import { AdventureContent } from './content.repository';
import { AdventureDiscovery } from './discovery.repository';
import * as discovery from './discovery.contract';
import { AdventureOperations } from './operations.repository';
import * as contract from './contracts';

const id = (raw: string) => validate(canonicalId,raw);

@Controller('v1/staff/adventure')
@UseGuards(SessionGuard)
class AdventureStaffController {
  constructor(private readonly content: AdventureContent, private readonly assets: AdventureAssets, private readonly operations: AdventureOperations,
    private readonly discovery: AdventureDiscovery) {}

  @Get('discovery/:universe')
  discoveryConfiguration(@Req() { staff }: SessionRequest, @Param('universe') value: string) {
    requirePermission(staff,'adventure.read');
    return this.discovery.configuration(validate(universe,value));
  }

  @Patch('discovery/:universe')
  updateDiscovery(@Req() { staff }: SessionRequest, @Param('universe') value: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.discovery.update(staff.id,validate(universe,value),validate(discovery.updateDiscovery,body));
  }

  @Get('dashboard')
  dashboard(@Req() { staff }: SessionRequest, @Query('universe') query: unknown) {
    requirePermission(staff,'adventure.read');
    return this.content.dashboard(validate(universe.optional(),query),staff.permissions.includes('adventure.enquiries'));
  }

  @Get('review')
  review(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff,'adventure.read');
    return this.content.review(validate(contract.reviewQuery,query));
  }

  @Get('content/:kind')
  list(@Req() { staff }: SessionRequest, @Param('kind') kind: string, @Query() query: unknown) {
    requirePermission(staff,'adventure.read');
    return this.content.list(validate(contract.kind,kind),validate(contract.contentQuery,query));
  }

  @Get('records/:id')
  record(@Req() { staff }: SessionRequest, @Param('id') raw: string) {
    requirePermission(staff,'adventure.read');
    return this.content.get(id(raw));
  }

  @Get('collections')
  collections(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff,'adventure.read');
    return this.content.collections(validate(contract.collectionQuery,query));
  }

  @Get('experiences/:id/preview')
  experiencePreview(@Req() { staff }: SessionRequest, @Param('id') raw:string) {
    requirePermission(staff,'adventure.read');
    return this.content.experiencePreview(id(raw));
  }

  @Get('disciplines')
  disciplines(@Req() { staff }: SessionRequest) {
    requirePermission(staff,'adventure.read');
    return this.content.disciplines();
  }

  @Get('destinations/:id/preview')
  @Header('Cache-Control','private, no-store')
  destinationPreview(@Req() { staff }: SessionRequest, @Param('id') raw: string) {
    requirePermission(staff,'adventure.read');
    return this.content.destinationPreview(id(raw));
  }

  @Post('records')
  create(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.content.save(staff.id,validate(contract.contentInput,body));
  }

  @Patch('records/:id')
  edit(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.content.save(staff.id,validate(contract.contentInput,body),id(raw));
  }

  @Patch('records/:id/publication')
  publication(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.content.changePublication(staff.id,id(raw),validate(contract.lifecycleInput,body));
  }

  @Post('records/:id/media')
  media(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.assets.media(staff.id,id(raw),validate(contract.recordMediaInput,body));
  }

  @Patch('records/:id/media/:asset')
  updateMedia(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Param('asset') asset: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.assets.updateMedia(staff.id,id(raw),id(asset),validate(contract.recordMediaUpdate,body));
  }

  @Patch('records/:id/recommendations/:recommendation')
  changeRecommendation(@Req() { staff }: SessionRequest, @Param('id') raw:string,
    @Param('recommendation') recommendation:string,@Body() body:unknown) {
    requirePermission(staff,'adventure.manage');
    return this.content.changeRecommendation(staff.id,id(raw),id(recommendation),validate(contract.recommendationChange,body));
  }

  @Post('records/:id/recommendations')
  recommend(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.content.recommend(staff.id,id(raw),validate(contract.recommendationInput,body));
  }

  @Post('routes/:id/versions')
  uploadGpx(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.assets.uploadGpx(staff.id,id(raw),validate(contract.gpxInput,body));
  }

  @Post('routes/:id/versions/:version/approval')
  approve(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Param('version') version: string) {
    requirePermission(staff,'adventure.publish');
    return this.assets.approve(staff.id,id(raw),id(version));
  }

  @Patch('routes/:id/access-authority')
  accessAuthority(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.assets.saveAccessAuthority(staff.id,id(raw),validate(contract.accessAuthorityInput,body).authority);
  }

  @Post('routes/:id/verifications')
  verify(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.assets.verify(staff.id,id(raw),validate(contract.verificationInput,body));
  }

  @Patch('routes/:id/verifications/:verification/withdrawal')
  withdraw(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Param('verification') verification: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.assets.withdrawVerification(staff.id,id(raw),id(verification),validate(contract.withdrawVerification,body).reason);
  }

  @Post('routes/:id/restrictions')
  restrict(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.publish');
    return this.assets.restrict(staff.id,id(raw),validate(contract.restrictionInput,body));
  }

  @Get('media/:id')
  file(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Res() response: Parameters<AdventureAssets['deliver']>[2]) {
    requirePermission(staff,'adventure.read');
    return this.assets.deliver(id(raw),false,response);
  }

  @Get('organisers')
  organisers(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff,'adventure.read');
    return this.operations.organisers(validate(contract.organiserQuery,query));
  }

  @Get('organisers/:id')
  organiser(@Req() { staff }: SessionRequest, @Param('id') raw: string) {
    requirePermission(staff,'adventure.read');
    return this.operations.organiser(id(raw));
  }

  @Post('organisers')
  createOrganiser(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    const input = validate(contract.organiserInput,body);
    if (input.verified || input.relationship === 'active') requirePermission(staff,'adventure.publish');
    return this.operations.saveOrganiser(staff.id,input);
  }

  @Patch('organisers/:id')
  editOrganiser(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    requirePermission(staff,'adventure.publish');
    return this.operations.saveOrganiser(staff.id,validate(contract.organiserInput,body),id(raw));
  }

  @Get('sessions')
  sessions(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff,'adventure.read');
    return this.operations.sessions(validate(contract.sessionQuery,query));
  }

  @Get('sessions/:id')
  session(@Req() { staff }: SessionRequest, @Param('id') raw: string) {
    requirePermission(staff,'adventure.read');
    return this.operations.session(id(raw));
  }

  @Post('sessions')
  createSession(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.operations.saveSession(staff.id,validate(contract.sessionInput,body));
  }

  @Patch('sessions/:id')
  editSession(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.manage');
    return this.operations.saveSession(staff.id,validate(contract.sessionInput,body),id(raw));
  }

  @Get('enquiries')
  enquiries(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff,'adventure.enquiries');
    return this.operations.enquiries(validate(contract.enquiryQuery,query));
  }

  @Get('enquiries/:id')
  enquiry(@Req() { staff }: SessionRequest, @Param('id') raw: string) {
    requirePermission(staff,'adventure.enquiries');
    return this.operations.enquiry(id(raw));
  }

  @Patch('enquiries/:id')
  updateEnquiry(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.enquiries');
    return this.operations.updateEnquiry(staff.id,id(raw),validate(contract.enquiryUpdate,body));
  }

  @Post('enquiries/:id/participation')
  participation(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.enquiries');
    return this.operations.participation(staff.id,id(raw),validate(contract.participationInput,body).status);
  }

  @Post('enquiries/:id/attendance')
  attendance(@Req() { staff }: SessionRequest, @Param('id') raw: string, @Body() body: unknown) {
    requirePermission(staff,'adventure.enquiries');
    return this.operations.attendance(staff.id,id(raw),validate(contract.attendanceInput,body).attendance);
  }
}

@Controller('v1/public/adventure')
class AdventurePublicController {
  constructor(private readonly content: AdventureContent, private readonly assets: AdventureAssets, private readonly operations: AdventureOperations,
    private readonly accounts: WebsiteAccounts, private readonly captcha: ServiceCaptcha, private readonly discovery: AdventureDiscovery) {}

  @Get('discovery')
  discover(@Query() query: unknown) {
    return this.discovery.read(validate(discovery.discoveryQuery,query));
  }

  @Get('content')
  async landing(@Query() query: unknown) {
    const filters = validate(contract.publicQuery,query);
    const [destinations,routes,experiences] = await Promise.all(contract.kind.options.map(kind => this.content.list(kind,filters,true)));
    return { destinations,routes,experiences };
  }

  @Get('browse')
  browse(@Query() query: unknown) { return this.content.browse(validate(contract.browseQuery,query)); }

  @Get('destinations')
  destinations(@Query() query: unknown) {
    return this.discovery.destinations(validate(discovery.destinationDiscoveryQuery,query));
  }

  @Get('content/:kind')
  list(@Param('kind') kind: string,@Query() query: unknown) {
    return this.content.list(validate(contract.publicKind,kind),validate(contract.publicQuery,query),true);
  }

  @Get('content/:kind/:slug')
  detail(@Param('kind') kind: string,@Param('slug') value: string,@Query('includeConcepts') flag: unknown) {
    const includeConcepts=validate(contract.publicDetailQuery.shape.includeConcepts,flag);
    return this.content.publicDetail(validate(contract.publicKind,kind),validate(slug,value),false,includeConcepts==='true');
  }

  @Get('events')
  events(@Query() query: unknown) {
    return this.operations.events(validate(contract.eventQuery,query));
  }

  @Get('events/:slug')
  event(@Param('slug') value: string) {
    return this.content.publicDetail('experience',validate(slug,value),true);
  }

  @Get('sessions')
  sessions(@Query() query: unknown) {
    return this.operations.sessions(validate(contract.publicSessionQuery,query),true);
  }

  @Get('media/:id')
  file(@Param('id') raw: string, @Res() response: Parameters<AdventureAssets['deliver']>[2]) {
    return this.assets.deliver(id(raw),true,response);
  }

  @Post('enquiries')
  async submit(@Req() request: { ip?: string }, @Body() body: unknown, @Headers('idempotency-key') raw: string,
    @Headers('authorization') authorization?: string) {
    await this.operations.rateLimit('ip:' + (request.ip ?? 'unknown'),90);
    const key = id(raw);
    const { captchaToken,...input } = validate(contract.enquiryInput,body);
    const account = authorization ? await this.accounts.me(sessionHash(authorization)) : null;
    await this.captcha.verify(captchaToken,'adventure_enquiry');
    await this.operations.rateLimit(account ? 'account:' + account.id : 'email:' + input.email,12);
    return this.operations.submit(input,key,account?.id ?? null);
  }

  @Post('destinations/:slug/subscriptions')
  async subscribeToDestination(@Req() request: {ip?:string}, @Param('slug') raw:string, @Body() body:unknown) {
    await this.operations.rateLimit('ip:' + (request.ip ?? 'unknown'),90);
    const key = validate(slug,raw);
    const { captchaToken,...input } = validate(contract.destinationSubscriptionInput,body);
    await this.captcha.verify(captchaToken,'adventure_enquiry');
    await this.operations.rateLimit('email:' + input.email,12);
    return this.operations.subscribeToDestination(key,input);
  }
}

@Module({
  imports: [IdentityModule],
  controllers: [AdventureStaffController,AdventurePublicController,...editorialControllers,...dailyTipsControllers],
  providers: [DailyTips,AdventureEditorial,AdventureContent,AdventureDiscovery,AdventureAssets,AdventureOperations,ServiceCaptcha],
})
export class AdventureModule {}
