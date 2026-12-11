import { Body, ConflictException, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, page, pageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { searchPage } from '../../core/search-page';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

import { storedVehicleSaleMode, vehicleLeadMode } from '../vehicles/sale-mode';
export const editListing = z.strictObject({ saleMode:vehicleLeadMode,expectedRevision:z.number().int().positive() });
export const vehicleListing = z.object({
  id:canonicalId,vehicleId:canonicalId,manufacturer:z.string(),model:z.string(),variant:z.string(),code:z.string(),
  year:z.number().int(),saleMode:storedVehicleSaleMode,publishedAt:z.iso.datetime().nullable(),revision:z.number().int(),isDemo:z.boolean(),
});
const date = z.iso.date().refine(value=>value.slice(0,4)>='1000');
const interval = { from:date,to:date };
const validWindow = (value: { from:string;to:string }) => {
  const days = (Date.parse(value.to)-Date.parse(value.from))/86400000;
  return days>=0 && days<=92;
};
export const workshopCalendarEntry = z.object({
  id:canonicalId,day:z.iso.date(),manufacturer:z.string(),model:z.string(),location:z.string().nullable(),
  status:z.enum(['confirmed','in_progress','completed','cancelled']),
});
export const workshopCounts = z.object({
  day:z.iso.date(),confirmed:z.number().int(),inProgress:z.number().int(),completed:z.number().int(),cancelled:z.number().int(),
});

@Controller('v1/staff')
@UseGuards(SessionGuard)
export class OperationalRegistersController {
  constructor(private readonly database: Database) {}

  @Get('showroom/listings')
  listings(@Req() { staff }: SessionRequest,@Query() query: unknown) {
    requirePermission(staff,'vehicles.read');
    return searchPage(this.database,query,`SELECT l.id,v.id AS "vehicleId",m.name AS manufacturer,v.model,w.label AS variant,w.code,
      w.model_year AS year,l.sale_mode AS "saleMode",v.published_at AS "publishedAt",l.revision,
      (l.is_demo OR w.is_demo OR v.is_demo OR m.is_demo) AS "isDemo"
      FROM vehicle_listings l JOIN vehicle_variants w ON w.id=l.variant_id JOIN vehicles v ON v.id=w.vehicle_id
      JOIN manufacturers m ON m.id=v.manufacturer_id
      WHERE ($4 OR NOT(l.is_demo OR w.is_demo OR v.is_demo OR m.is_demo))
        AND strpos(lower(concat_ws(' ',m.name,v.model,w.label,w.code,l.id::text)),lower($1))>0
      ORDER BY m.name,v.model,w.model_year DESC,w.code,l.id`,[demoContentEnabled()]);
  }

  @Patch('showroom/listings/:id')
  listing(@Req() { staff }: SessionRequest,@Param('id') raw: unknown,@Body() payload: unknown) {
    requirePermission(staff,'vehicles.manage');
    const id = validate(canonicalId,raw);
    const input = validate(editListing,payload);
    return commercialWrite(this.database,staff.id,'showroom.listing.update',id,async connection => {
      const result = await connection.query(`UPDATE vehicle_listings l SET sale_mode=$2,revision=l.revision+1,updated_at=clock_timestamp()
        FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
        WHERE l.id=$1 AND l.revision=$3 AND l.variant_id=w.id AND NOT(l.is_demo OR w.is_demo OR v.is_demo OR m.is_demo)`,
      [id,input.saleMode,input.expectedRevision]);
      if (!result.rowCount) throw new ConflictException('Operational listing revision changed');
      return { id };
    });
  }

  @Get('workshop/calendar')
  async calendar(@Req() { staff }: SessionRequest,@Query() raw: unknown) {
    this.workshopAccess(staff);
    const filter = validate(pageQuery.extend(interval).refine(validWindow,'Window must be at most 93 days'),raw);
    const { rows } = await this.database.pool.query(`SELECT r.id,to_char(s.confirmed_date,'YYYY-MM-DD') AS day,
      s.manufacturer,s.model,s.workshop_location_id AS location,r.status
      FROM service_requests s JOIN requests r ON r.id=s.request_id
      WHERE s.confirmed_date BETWEEN $1 AND $2 AND r.status IN ('confirmed','in_progress','completed','cancelled')
      ORDER BY s.confirmed_date,r.id LIMIT $3 OFFSET $4`,[filter.from,filter.to,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Get('workshop/calendar/summary')
  async summary(@Req() { staff }: SessionRequest,@Query() raw: unknown) {
    this.workshopAccess(staff);
    requirePermission(staff,'reports.read');
    const filter = validate(pageQuery.extend(interval).refine(validWindow,'Window must be at most 93 days'),raw);
    const { rows } = await this.database.pool.query(`SELECT to_char(s.confirmed_date,'YYYY-MM-DD') AS day,
      count(*) FILTER(WHERE r.status='confirmed')::int AS confirmed,
      count(*) FILTER(WHERE r.status='in_progress')::int AS "inProgress",
      count(*) FILTER(WHERE r.status='completed')::int AS completed,
      count(*) FILTER(WHERE r.status='cancelled')::int AS cancelled
      FROM service_requests s JOIN requests r ON r.id=s.request_id
      WHERE s.confirmed_date BETWEEN $1 AND $2 AND r.status IN ('confirmed','in_progress','completed','cancelled')
      GROUP BY s.confirmed_date ORDER BY s.confirmed_date LIMIT $3 OFFSET $4`,[filter.from,filter.to,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  private workshopAccess(staff: SessionRequest['staff']) {
    requirePermission(staff,'workshop.appointments.read');
    requirePermission(staff,'locations.all');
  }
}
