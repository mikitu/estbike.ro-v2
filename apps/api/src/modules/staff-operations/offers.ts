import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

const state = z.enum(['draft','issued','accepted','withdrawn']);
const values = { terms:z.string().trim().min(1).max(2000),currency:z.enum(['RON','EUR']),
  amountMinor:z.string().regex(/^[1-9]\d{0,14}$/),validUntil:z.iso.date().refine(value=>value.slice(0,4)>='1000') };
const revision = z.number().int().positive();
export const offerCreate = z.strictObject({ enquiryId:canonicalId, listingId:canonicalId,...values });
export const offerUpdate = z.discriminatedUnion('type',[
  z.strictObject({ type:z.literal('edit'), expectedRevision:revision,...values }),
  z.strictObject({ type:z.literal('issue'), expectedRevision:revision }),
  z.strictObject({ type:z.literal('accept'), expectedRevision:revision,reference:label }),
  z.strictObject({ type:z.literal('withdraw'), expectedRevision:revision }),
]);
export const commercialOffer = z.object({
  id:canonicalId,enquiryId:canonicalId,vehicleId:canonicalId,customer:z.string(),listing:z.string(),status:state,
  ...values,revision,createdAt:z.iso.datetime(),expired:z.boolean(),acceptanceReference:z.string().nullable(),
});

@Controller('v1/staff/sales/offers')
@UseGuards(SessionGuard)
export class OffersController {
  constructor(private readonly database: Database) {}

  @Get()
  async list(@Req() { staff }:SessionRequest,@Query() payload:unknown) {
    requirePermission(staff,'sales.enquiries.read');
    const filter = validate(pageQuery.extend({
      q:z.string().trim().max(120).regex(/^[^\x00]*$/).default(''),enquiryId:canonicalId.optional(),
    }),payload);
    const {rows} = await this.database.pool.query(`SELECT o.id,o.enquiry_id AS "enquiryId",v.id AS "vehicleId",
      r.contact_name AS customer,concat_ws(' · ',m.name,v.model,w.label,w.code) AS listing,
      o.terms,o.currency,o.amount_minor::text AS "amountMinor",to_char(o.valid_until,'YYYY-MM-DD') AS "validUntil",
      o.status,o.revision,o.created_at AS "createdAt",o.valid_until<(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date AS expired,
      o.acceptance_reference AS "acceptanceReference"
      FROM commercial_offers o JOIN requests r ON r.id=o.enquiry_id JOIN vehicle_listings l ON l.id=o.listing_id
      JOIN vehicle_variants w ON w.id=l.variant_id JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
      WHERE ($1::uuid IS NULL OR o.enquiry_id=$1)
        AND strpos(lower(concat_ws(' ',o.id::text,r.contact_name,m.name,v.model,w.label,w.code)),lower($2))>0
      ORDER BY o.created_at DESC,o.id LIMIT $3 OFFSET $4`,[filter.enquiryId??null,filter.q,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Post()
  create(@Req() { staff }:SessionRequest,@Body() payload:unknown) {
    requirePermission(staff,'sales.enquiries.update');
    requirePermission(staff,'sales.enquiries.read');
    requirePermission(staff,'vehicles.read');
    const input = validate(offerCreate,payload);
    const id = randomUUID();
    return commercialWrite(this.database,staff.id,'sales.offer.create',id,async connection => {
      const enquiry = await connection.query(`SELECT r.id FROM quote_requests q JOIN requests r ON r.id=q.request_id
        WHERE r.id=$1 AND r.status NOT IN ('completed','cancelled') FOR UPDATE OF r`,[input.enquiryId]);
      if (!enquiry.rowCount) throw new ConflictException('Open sales enquiry required');
      const listing = await connection.query(`SELECT 1 FROM vehicle_listings l JOIN vehicle_variants w ON w.id=l.variant_id
        JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
        WHERE l.id=$1 AND NOT(l.is_demo OR w.is_demo OR v.is_demo OR m.is_demo)`,[input.listingId]);
      if (!listing.rowCount) throw new NotFoundException('Operational listing not found');
      const inserted = await connection.query(`INSERT INTO commercial_offers(id,enquiry_id,listing_id,terms,currency,amount_minor,valid_until,created_by)
        SELECT $1,$2,$3,$4,$5,$6,$7,$8 WHERE $7::date>=(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date`,
      [id,input.enquiryId,input.listingId,input.terms,input.currency,input.amountMinor,input.validUntil,staff.id]);
      if (!inserted.rowCount) throw new ConflictException('Offer date has passed');
      return { id };
    });
  }

  @Patch(':id')
  mutate(@Req() { staff }:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    requirePermission(staff,'sales.enquiries.update');
    requirePermission(staff,'sales.enquiries.read');
    const id = validate(canonicalId,raw);
    const input = validate(offerUpdate,payload);
    return commercialWrite(this.database,staff.id,'sales.offer.'+input.type,id,async connection => {
      const {rows:[current]} = await connection.query<{ status:string;revision:number;expired:boolean }>(
        `SELECT status,revision,valid_until<(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date AS expired
        FROM commercial_offers WHERE id=$1 FOR UPDATE`,[id]);
      if (!current) throw new NotFoundException('Offer not found');
      if (current.revision!==input.expectedRevision) throw new ConflictException('Offer revision changed');
      if (input.type==='edit') {
        if (current.status!=='draft') throw new ConflictException('Only draft offers can be edited');
        const edited = await connection.query(`UPDATE commercial_offers SET terms=$2,currency=$3,amount_minor=$4,valid_until=$5,revision=revision+1
          WHERE id=$1 AND $5::date>=(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date`,
        [id,input.terms,input.currency,input.amountMinor,input.validUntil]);
        if (!edited.rowCount) throw new ConflictException('Offer date has passed');
      } else {
        const status = input.type==='issue'?'issued':input.type==='accept'?'accepted':'withdrawn';
        const allowed = input.type==='issue'?current.status==='draft'&&!current.expired:
          input.type==='accept'?current.status==='issued'&&!current.expired:['draft','issued'].includes(current.status);
        if (!allowed) throw new ConflictException('Offer state or expiry blocks this action');
        await connection.query(`UPDATE commercial_offers SET status=$2,acceptance_reference=$3,revision=revision+1 WHERE id=$1`,
        [id,status,input.type==='accept'?input.reference:null]);
      }
      return { id };
    });
  }
}
