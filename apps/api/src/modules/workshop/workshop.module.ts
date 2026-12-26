import { Body, Controller, Get, GoneException, Headers, Module, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { deploymentEnvironment } from '../../core/config';
import { requireJson, validate } from '../../core/validation';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { filters, idempotencyKey, statusUpdate, submission } from '../requests/contracts';
import { WorkshopHistoryController } from './history';
import { WorkshopTeamController } from './team';
import { WorkshopCertificationFilesController } from './team-files';
import { WorkshopPartsController } from './parts';
import { WorkshopQuotationsController } from './quotations';
import { WorkshopJobsController } from './jobs';
import { WorkshopIntakeController } from './intake';
import { WorkshopPlanningController } from './planning';
import { RequestsModule } from '../requests/requests.module';
import { RequestsRepository } from '../requests/requests.repository';

import { PublicServiceController, ServiceRateGuard, ServiceUploadCapacity } from './public-service';
import { PublicServiceRepository } from './public-service.repository';
import { ServiceCaptcha } from './service-captcha';
import { ServiceRequestCopy } from './service-request-copy';

export const workshopIntake = submission.options[1].omit({ kind: true });
export const confirmation = statusUpdate.pick({ expectedVersion: true, note: true }).extend({
  confirmedDate: z.iso.date().refine(value => value.slice(0, 4) >= '1000'),
});
const workshopFilters = filters.omit({ kind: true });

@Controller('v1/public/workshop/appointment-requests')
class PublicWorkshopController {
  constructor(private readonly requests: RequestsRepository) {}

  @Post()
  submit(@Body() payload: unknown, @Headers('idempotency-key') key: unknown, @Headers('content-type') type?: string) {
    if (deploymentEnvironment() === 'production' || process.env.NODE_ENV === 'production') {
      throw new GoneException('Submit service requests at /v1/public/workshop/service-requests');
    }
    requireJson(type);
    return this.requests.create({ kind: 'appointment', ...validate(workshopIntake, payload) }, validate(idempotencyKey, key),'website');
  }
}

@Controller('v1/staff/workshop/appointments')
@UseGuards(SessionGuard)
class StaffWorkshopController {
  constructor(private readonly requests: RequestsRepository) {}

  @Get()
  list(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'workshop.appointments.read');
    requirePermission(staff, 'locations.all');
    return this.requests.list({ ...validate(workshopFilters, query), kind: 'appointment' });
  }

  @Get(':id')
  detail(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'workshop.appointments.read');
    requirePermission(staff, 'locations.all');
    return this.requests.detail(validate(canonicalId, id), undefined, 'appointment');
  }

  @Post(':id/confirm')
  confirm(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'workshop.appointments.manage');
    requirePermission(staff, 'locations.all');
    return this.requests.updateStatus(
      validate(canonicalId, id), { ...validate(confirmation, body), status: 'confirmed' }, staff.id, true,
    );
  }
}

@Module({ imports: [IdentityModule, RequestsModule], providers: [PublicServiceRepository, ServiceRateGuard, ServiceUploadCapacity, ServiceCaptcha, ServiceRequestCopy], controllers: [PublicServiceController, PublicWorkshopController, StaffWorkshopController, WorkshopPlanningController, WorkshopIntakeController, WorkshopJobsController, WorkshopQuotationsController, WorkshopPartsController, WorkshopHistoryController,WorkshopTeamController,WorkshopCertificationFilesController] })
export class WorkshopModule {}
