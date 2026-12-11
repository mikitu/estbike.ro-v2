import { Body, Controller, Get, Injectable, Module, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { compatibilityVerdict, ProductCompatibility, ProductCompatibilityController } from './product-compatibility';

import { PublicFitmentController, VehicleFitment, VehicleFitmentController } from './vehicle-fitment';

export const compatibilityPair = z.strictObject({ vehicleVariantId: canonicalId, productVariantId: canonicalId });
export const compatibilityInput = compatibilityPair.extend({
  verdict: compatibilityVerdict,
  evidence: z.string().trim().min(1).max(400),
});

@Injectable()
class Compatibility {
  constructor(private readonly database: Database) {}

  async publishedStatus(pair: z.infer<typeof compatibilityPair>) {
    const { rows: [row] } = await this.database.pool.query<QueryResultRow & { verdict: z.infer<typeof compatibilityVerdict> }>(
      `SELECT CASE WHEN a.verdict='compatible' AND a.conditions IS NOT NULL THEN 'unknown' ELSE a.verdict END AS verdict
       FROM current_compatibility_rules a JOIN vehicle_variants vv ON vv.id = a.vehicle_variant_id
       JOIN vehicles v ON v.id = vv.vehicle_id JOIN manufacturers m ON m.id = v.manufacturer_id
       JOIN products p ON p.id = a.product_id JOIN product_variants pv ON pv.product_id = p.id
       WHERE a.vehicle_variant_id = $1 AND pv.id = $2
         AND (a.product_variant_id = pv.id OR a.product_variant_id IS NULL)
         AND p.compatibility_mode IS DISTINCT FROM 'not_applicable'
         AND v.published_at IS NOT NULL AND m.published_at IS NOT NULL AND p.published_at IS NOT NULL
       ORDER BY (a.product_variant_id IS NOT NULL) DESC LIMIT 1`, [pair.vehicleVariantId, pair.productVariantId],
    );
    return { verdict: row?.verdict ?? 'unknown' };
  }
}

@Controller('v1/public/compatibility')
class PublicCompatibilityController {
  constructor(private readonly compatibility: Compatibility) {}

  @Get()
  status(@Query() query: unknown) {
    return this.compatibility.publishedStatus(validate(compatibilityPair, query));
  }
}

@Controller('v1/staff/compatibility')
@UseGuards(SessionGuard)
class StaffCompatibilityController {
  constructor(private readonly compatibility: ProductCompatibility) {}

  @Post()
  record(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'compatibility.review');
    return this.compatibility.legacyRecord(staff.id, validate(compatibilityInput, body));
  }
}

@Module({ imports: [IdentityModule], providers: [Compatibility, ProductCompatibility, VehicleFitment],
  controllers: [PublicCompatibilityController, StaffCompatibilityController, ProductCompatibilityController, VehicleFitmentController, PublicFitmentController] })
export class CompatibilityModule {}
