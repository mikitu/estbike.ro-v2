import {
  Body, Controller, Get, Headers, Module, Param, ParseUUIDPipe, Patch, Post,
  Query, Req, UseGuards,
} from '@nestjs/common';
import { filters, idempotencyKey, statusUpdate, submission } from './contracts';
import { requireJson, validate } from '../../core/validation';
import { RequestsRepository } from './requests.repository';
import { StaffGuard, type StaffRequest } from '../identity/staff.guard';

@Controller('v1/requests')
class RequestsController {
  constructor(private readonly requests: RequestsRepository) {}

  @Post()
  create(@Body() body: unknown, @Headers('idempotency-key') key: unknown, @Headers('content-type') type?: string) {
    requireJson(type);
    return this.requests.create(validate(submission, body), validate(idempotencyKey, key));
  }

  @Get()
  @UseGuards(StaffGuard)
  list(@Query() query: unknown) {
    return this.requests.list(validate(filters, query));
  }

  @Get(':id')
  @UseGuards(StaffGuard)
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.requests.detail(id.toLowerCase());
  }

  @Patch(':id/status')
  @UseGuards(StaffGuard)
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: unknown,
    @Headers('content-type') type: string | undefined,
    @Req() request: StaffRequest,
  ) {
    requireJson(type);
    return this.requests.updateStatus(id.toLowerCase(), validate(statusUpdate, body), request.staffId);
  }

}

@Module({ controllers: [RequestsController], providers: [RequestsRepository, StaffGuard], exports: [RequestsRepository] })
export class RequestsModule {}
