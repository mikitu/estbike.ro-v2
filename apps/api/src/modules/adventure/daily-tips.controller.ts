import { Body, Controller, Get, Header, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { canonicalId } from '../../core/commercial';
import { validate } from '../../core/validation';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import * as contract from './daily-tips.contract';
import { DailyTips } from './daily-tips.repository';

@Controller('v1/staff/adventure/daily-tips')
@UseGuards(SessionGuard)
class StaffDailyTipsController {
  constructor(private readonly tips: DailyTips) {}

  @Get()
  @Header('Cache-Control','private, no-store')
  list(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'adventure.read');
    return this.tips.staffList(validate(contract.staffQuery, query));
  }

  @Get(':id')
  @Header('Cache-Control','private, no-store')
  get(@Req() { staff }: SessionRequest, @Param('id') id: string) {
    requirePermission(staff, 'adventure.read');
    return this.tips.get(validate(canonicalId, id));
  }

  @Post()
  create(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'adventure.manage');
    return this.tips.create(staff.id, validate(contract.fields, body));
  }

  @Patch(':id')
  edit(@Req() { staff }: SessionRequest, @Param('id') id: string, @Body() body: unknown) {
    requirePermission(staff, 'adventure.manage');
    return this.tips.save(staff.id, validate(canonicalId, id), validate(contract.edit, body));
  }

  @Patch(':id/schedule')
  schedule(@Req() { staff }: SessionRequest, @Param('id') id: string, @Body() body: unknown) {
    requirePermission(staff, 'adventure.publish');
    return this.tips.schedule(staff.id, validate(canonicalId, id), validate(contract.schedule, body));
  }

  @Patch(':id/lifecycle')
  lifecycle(@Req() { staff }: SessionRequest, @Param('id') id: string, @Body() body: unknown) {
    const input = validate(contract.lifecycle, body);
    requirePermission(staff, input.action === 'publish' || input.action === 'withdraw' ? 'adventure.publish' : 'adventure.manage');
    return this.tips.transition(staff.id, validate(canonicalId, id), input);
  }
}

@Controller('v1/public/adventure/daily-tips')
class PublicDailyTipsController {
  constructor(private readonly tips: DailyTips) {}

  @Get()
  list(@Query() query: unknown) {
    return this.tips.publicList(validate(contract.publicQuery, query));
  }
}

export const dailyTipsControllers = [StaffDailyTipsController, PublicDailyTipsController];
