import { Body, Controller, Get, Header, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, slug } from '../../core/commercial';
import { validate } from '../../core/validation';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { AdventureAssets } from './assets';
import { mediaInput, mediaUpdate } from './contracts';
import * as contract from './editorial.contract';
import { AdventureEditorial } from './editorial.repository';

const id = (raw:string) => validate(canonicalId,raw);

@Controller('v1/staff/adventure/editorial')
@UseGuards(SessionGuard)
class EditorialStaffController {
  constructor(private readonly editorial:AdventureEditorial,private readonly assets:AdventureAssets) {}

  @Get('registry')
  @Header('Cache-Control','private, no-store')
  registry(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    requirePermission(staff,'adventure.read');
    return this.editorial.list(validate(contract.query,query),true);
  }

  @Get('contract')
  @Header('Cache-Control','private, no-store')
  contract(@Req() {staff}:SessionRequest) {
    requirePermission(staff,'adventure.read');
    return contract.contractRegistry();
  }

  @Get('references')
  @Header('Cache-Control','private, no-store')
  references(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    requirePermission(staff,'adventure.read');
    return this.editorial.lookup(validate(contract.refQuery,query));
  }

  @Post('articles')
  create(@Req() {staff}:SessionRequest,@Body() body:unknown) {
    requirePermission(staff,'adventure.manage');
    return this.editorial.create(staff.id,validate(contract.create,body));
  }

  @Post('import')
  import(@Req() {staff}:SessionRequest,@Body() body:unknown,@Query('dryRun') dryRun:unknown) {
    requirePermission(staff,'adventure.manage');
    return this.editorial.import(staff.id,validate(contract.manifest,body),validate(z.enum(['true','false']).optional(),dryRun)==='true');
  }

  @Get('articles/:id')
  @Header('Cache-Control','private, no-store')
  article(@Req() {staff}:SessionRequest,@Param('id') raw:string) {
    requirePermission(staff,'adventure.read');
    return this.editorial.staff(id(raw));
  }

  @Patch('articles/:id')
  save(@Req() {staff}:SessionRequest,@Param('id') raw:string,@Body() body:unknown) {
    requirePermission(staff,'adventure.manage');
    return this.editorial.save(staff.id,id(raw),validate(contract.edit,body));
  }

  @Patch('articles/:id/lifecycle')
  lifecycle(@Req() {staff}:SessionRequest,@Param('id') raw:string,@Body() body:unknown) {
    const input = validate(contract.lifecycle,body);
    requirePermission(staff,input.action === 'publish' || input.action === 'archive' || input.action === 'restore'
      || input.action === 'reopen' ? 'adventure.publish' : 'adventure.manage');
    return this.editorial.lifecycle(staff.id,id(raw),input);
  }

  @Get('articles/:id/preview')
  @Header('Cache-Control','private, no-store')
  @Header('X-Robots-Tag','noindex, nofollow')
  preview(@Req() {staff}:SessionRequest,@Param('id') raw:string,@Query('revision') revision:unknown) {
    requirePermission(staff,'adventure.read');
    return this.editorial.detail(id(raw),true,validate(z.coerce.number().int().positive().optional(),revision));
  }

  @Post('articles/:id/media')
  upload(@Req() {staff}:SessionRequest,@Param('id') raw:string,@Body() body:unknown) {
    requirePermission(staff,'adventure.manage');
    const input = validate(mediaInput,body);
    if (input.rights === 'cleared') requirePermission(staff,'adventure.publish');
    return this.assets.media(staff.id,id(raw),input,true);
  }

  @Patch('articles/:id/media/:asset')
  rights(@Req() {staff}:SessionRequest,@Param('id') raw:string,@Param('asset') asset:string,@Body() body:unknown) {
    requirePermission(staff,'adventure.publish');
    return this.assets.updateMedia(staff.id,id(raw),id(asset),validate(mediaUpdate,body),true);
  }
}

@Controller('v1/public/adventure/articles')
class EditorialPublicController {
  constructor(private readonly editorial:AdventureEditorial) {}

  @Get()
  list(@Query() query:unknown) {
    return this.editorial.list(validate(contract.query,query));
  }

  @Get('redirects/:slug')
  redirect(@Param('slug') raw:string) {
    return this.editorial.redirect(validate(slug,raw));
  }

  @Get(':slug')
  detail(@Param('slug') raw:string) {
    return this.editorial.detail(validate(slug,raw));
  }
}

export const editorialControllers = [EditorialStaffController,EditorialPublicController];
