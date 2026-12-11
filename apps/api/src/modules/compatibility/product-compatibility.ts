import { randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException,
  Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId, page, pageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

export const compatibilityVerdict = z.enum(['compatible', 'incompatible', 'unknown']);
export const compatibilityMode = z.enum(['not_applicable', 'universal', 'vehicle_specific']);
const evidence = z.string().trim().min(1).max(400);
const conditions = z.string().trim().min(1).max(1000);
export const compatibilitySettingsInput = z.strictObject({
  mode: compatibilityMode, expectedVersion: z.number().int().min(1),
  conditions: conditions.nullable().optional(), source: evidence.nullable().optional(),
}).refine(data => data.mode === 'universal' || (!data.conditions && !data.source), {
  message: 'Product-level technical conditions are only available for universal products',
});
export const compatibilityRuleInput = z.strictObject({
  vehicleVariantId: canonicalId, productVariantId: canonicalId.nullable(),
  verdict: compatibilityVerdict, evidence, conditions: conditions.nullable().optional(),
  expectedRuleId: canonicalId.nullable(), archived: z.boolean().optional(),
}).refine(data => !data.archived || data.expectedRuleId !== null, {
  message: 'An existing rule is required to archive a compatibility rule',
});

const compatibilityRulesQuery = pageQuery.extend({
  q: z.string().trim().max(120).prefault(''),
  manufacturer: canonicalId.optional(), verdict: compatibilityVerdict.optional(), needsReview:z.literal('true').optional(),
  archived: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
  scope: z.enum(['product', 'sku']).optional(), year: z.coerce.number().int().min(1900).max(2200).optional(),
});
const ruleHistoryQuery = pageQuery.extend({
  vehicleVariantId: canonicalId, productVariantId: canonicalId.optional(),
});

const modeSql = 'compatibility_mode AS mode, compatibility_conditions AS conditions, compatibility_source AS source';
type Settings = { mode: z.infer<typeof compatibilityMode> | null; conditions: string | null; source: string | null };
type ScopedProduct = Settings & { version: number };
type RuleInput = z.infer<typeof compatibilityRuleInput>;

async function requireProduct(connection: PoolClient, id: string, lock = false) {
  const { rows: [product] } = await connection.query<ScopedProduct>(
    `SELECT version, ${modeSql} FROM products
     WHERE id=$1 AND (NOT is_demo OR $2) ${lock ? 'FOR UPDATE' : ''}`, [id, demoContentEnabled()],
  );
  if (!product) throw new NotFoundException('Product not found');
  return product;
}

async function assertLegacyEditAllowed(db: PoolClient, id: string, input: Pick<RuleInput, 'vehicleVariantId' | 'productVariantId'>) {
  const { rowCount }=await db.query(`SELECT 1 FROM latest_compatibility_rules WHERE product_id=$1 AND vehicle_variant_id=$2
    AND (product_variant_id IS NULL OR $3::uuid IS NULL OR product_variant_id=$3)
    AND association_id IS NOT NULL AND NOT archived LIMIT 1`,[id,input.vehicleVariantId,input.productVariantId]);
  if (rowCount) throw new ConflictException('Edit this association in the vehicle model workspace');
}

const verdictCounts = `
  SELECT count(*) FILTER (WHERE NOT archived)::integer AS rules,
    count(DISTINCT vehicle_id) FILTER (WHERE NOT archived AND NOT demo AND verification='verified' AND verdict='compatible')::integer AS compatible,
    count(*) FILTER (WHERE NOT archived AND verdict='unknown')::integer AS unknown,
    count(*) FILTER (WHERE NOT archived AND verdict='incompatible')::integer AS incompatible
  FROM rules`;

@Injectable()
export class ProductCompatibility {
  constructor(private readonly database: Database) {}

  settings(id: string, actor: string, input: z.infer<typeof compatibilitySettingsInput>) {
    return commercialWrite(this.database, actor, 'compatibility.configure', id, async connection => {
      const product = await requireProduct(connection, id, true);
      if (product.version !== input.expectedVersion) throw new ConflictException('Product changed');
      if (input.mode === 'not_applicable' && (await connection.query(
        'SELECT 1 FROM latest_compatibility_rules WHERE product_id=$1 AND NOT archived LIMIT 1', [id],
      )).rowCount) throw new ConflictException('Archive active rules before choosing not applicable');
      if (input.mode === 'universal' && (await connection.query(
        "SELECT 1 FROM latest_compatibility_rules WHERE product_id=$1 AND NOT archived AND verdict='compatible' LIMIT 1", [id],
      )).rowCount) throw new ConflictException('Archive positive rules before choosing universal');
      await connection.query(
        `UPDATE products SET compatibility_mode=$2, compatibility_conditions=$3, compatibility_source=$4,
         version=version+1 WHERE id=$1`,
        [id, input.mode, input.conditions ?? null, input.source ?? null],
      );
      return { version: product.version + 1 };
    });
  }

  async record(id: string, actor: string, input: RuleInput) {
    const ruleId = randomUUID();
    await commercialWrite(this.database, actor, input.archived ? 'compatibility.archive' : 'compatibility.review', ruleId,
      async connection => {
        const product = await requireProduct(connection, id, true);
        if (product.mode !== 'vehicle_specific' && product.mode !== 'universal') {
          throw new ConflictException('Configure vehicle compatibility first');
        }
        await this.ensureTargets(connection, id, input);
        await assertLegacyEditAllowed(connection,id,input);
        const { rows: [current] } = await connection.query<{ id: string; verdict: RuleInput['verdict']; evidence: string; conditions: string | null }>(
          `SELECT id, verdict, evidence, conditions FROM current_compatibility_rules
           WHERE product_id=$1 AND vehicle_variant_id=$2 AND product_variant_id IS NOT DISTINCT FROM $3::uuid`,
          [id, input.vehicleVariantId, input.productVariantId],
        );
        if ((current?.id ?? null) !== input.expectedRuleId) throw new ConflictException('Compatibility rule changed or already exists');
        if (!input.archived && product.mode === 'universal' && input.verdict === 'compatible') {
          throw new BadRequestException('Universal rules must record an exclusion or an unknown result');
        }
        const revision = input.archived && current ? current : input;
        await this.insert(connection, id, actor, {
          ...input, verdict: revision.verdict, evidence: revision.evidence, conditions: revision.conditions,
        }, ruleId);
      },
    );
    return { id: ruleId };
  }

  async legacyRecord(actor: string, input: Omit<RuleInput, 'expectedRuleId'> & { productVariantId: string }) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'compatibility.review', id, async connection => {
      const { rows: [variant] } = await connection.query<{ product_id: string }>(
        'SELECT product_id FROM product_variants WHERE id=$1', [input.productVariantId],
      );
      if (!variant) throw new BadRequestException('Product variant not found');
      const product = await requireProduct(connection, variant.product_id, true);
      if (product.mode === 'not_applicable' || (product.mode === 'universal' && input.verdict === 'compatible')) {
        throw new ConflictException('Verdict does not apply to this compatibility mode');
      }
      await this.ensureTargets(connection, variant.product_id, input);
      await assertLegacyEditAllowed(connection,variant.product_id,input);
      await this.insert(connection, variant.product_id, actor, input, id);
    });
    return { id };
  }

  private async ensureTargets(connection: PoolClient, productId: string, input: Pick<RuleInput, 'productVariantId' | 'vehicleVariantId'>) {
    const { rows: [target] } = await connection.query<{ vehicle: boolean; sku: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM vehicle_variants vv JOIN vehicles v ON v.id=vv.vehicle_id
         JOIN manufacturers m ON m.id=v.manufacturer_id
         WHERE vv.id=$1 AND ($4 OR NOT (vv.is_demo OR v.is_demo OR m.is_demo))) AS vehicle,
       ($2::uuid IS NULL OR EXISTS(SELECT 1 FROM product_variants WHERE id=$2 AND product_id=$3
         AND ($4 OR NOT is_demo))) AS sku`,
      [input.vehicleVariantId, input.productVariantId, productId, demoContentEnabled()],
    );
    if (!target.vehicle || !target.sku) throw new BadRequestException('Vehicle or product variant is not available');
  }

  private insert(connection: PoolClient, product: string, actor: string, input: Omit<RuleInput, 'expectedRuleId'>, id: string) {
    return connection.query(
      `INSERT INTO compatibility_assertions
       (id,product_id,vehicle_variant_id,product_variant_id,verdict,evidence,conditions,archived,reviewed_by,reviewed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)`,
      [id, product, input.vehicleVariantId, input.productVariantId, input.verdict, input.evidence,
        input.conditions ?? null, input.archived ?? false, actor],
    );
  }

  list(id: string, query: z.infer<typeof compatibilityRulesQuery>) {
    return this.database.transaction(async connection => {
      const { mode, conditions, source, version } = await requireProduct(connection, id);
      const { rows: [data] } = await connection.query(
        `WITH rules AS (
          SELECT a.id, a.vehicle_variant_id AS "vehicleVariantId", v.id AS vehicle_id,
            m.id AS "manufacturerId", m.name AS manufacturer, v.model, v.universe,
            vv.label AS "vehicleVariant", vv.code, vv.model_year AS year, a.product_variant_id AS "productVariantId",
            pv.sku, a.verdict, a.conditions, a.evidence, a.reviewed_at AS "reviewedAt", staff.display_name AS reviewer,
            a.archived,a.association_id AS "associationId",v.id AS "modelId",a.verification_status AS verification,
            (vv.is_demo OR v.is_demo OR m.is_demo OR p.is_demo OR coalesce(pv.is_demo,false) OR coalesce(a.fitment_details ? 'demoScenario',false)) AS demo,
            a.product_variant_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM current_compatibility_rules inherited WHERE inherited.product_id=a.product_id
              AND inherited.vehicle_variant_id=a.vehicle_variant_id AND inherited.product_variant_id IS NULL
            ) AS exception, a.sequence_no AS sequence
          FROM latest_compatibility_rules a JOIN products p ON p.id=a.product_id
          JOIN vehicle_variants vv ON vv.id=a.vehicle_variant_id JOIN vehicles v ON v.id=vv.vehicle_id
          JOIN manufacturers m ON m.id=v.manufacturer_id JOIN staff_accounts staff ON staff.id=a.reviewed_by
          LEFT JOIN product_variants pv ON pv.id=a.product_variant_id
          WHERE a.product_id=$1 AND ($9 OR NOT (vv.is_demo OR v.is_demo OR m.is_demo OR p.is_demo OR
            coalesce(pv.is_demo,false) OR coalesce(a.fitment_details ? 'demoScenario',false)))
        ), filtered AS (
          SELECT * FROM rules
          WHERE strpos(lower(concat_ws(' ',manufacturer,model,"vehicleVariant",code,year,sku)),lower($2))>0
            AND ($3::uuid IS NULL OR "manufacturerId"=$3)
            AND ($4::text IS NULL OR verdict=$4)
            AND ($5::text IS NULL OR ("productVariantId" IS NULL)=($5='product'))
            AND ($6::integer IS NULL OR year=$6) AND archived=$10
            AND (NOT $11::boolean OR verification='pending' OR ("associationId" IS NULL AND verdict='unknown'))
        ), results AS (
          SELECT * FROM filtered ORDER BY manufacturer,model,year DESC,code,sequence DESC LIMIT $7 OFFSET $8
        )
        SELECT (SELECT row_to_json(summary) FROM (${verdictCounts}) summary) AS summary,
          (SELECT count(*)::integer FROM filtered) AS total,
          EXISTS(SELECT 1 FROM rules WHERE archived) AS "hasArchived",
          COALESCE((SELECT jsonb_agg(to_jsonb(results)-'sequence'-'vehicle_id' ORDER BY manufacturer,model,year DESC,code,sequence DESC) FROM results),'[]') AS items,
          COALESCE((SELECT jsonb_agg(brands ORDER BY brands.name)
            FROM (SELECT DISTINCT "manufacturerId" AS id, manufacturer AS name FROM rules) brands),'[]') AS manufacturers,
          COALESCE((SELECT jsonb_agg(year ORDER BY year DESC) FROM (SELECT DISTINCT year FROM rules) years),'[]') AS years`,
        [id, query.q, query.manufacturer ?? null, query.verdict ?? null, query.scope ?? null, query.year ?? null,
          query.limit + 1, query.offset, demoContentEnabled(), query.archived ?? false, Boolean(query.needsReview)],
      );
      return { ...data, ...page(data.items, query), mode, conditions, source, version };
    });
  }

  history(id: string, query: z.infer<typeof ruleHistoryQuery>) {
    return this.database.transaction(async connection => {
      await requireProduct(connection, id);
      const { rows } = await connection.query(
        `SELECT a.id, a.verdict, a.evidence, a.conditions, a.archived,a.verification_status AS verification, a.reviewed_at AS "reviewedAt", staff.display_name AS reviewer
         FROM compatibility_assertions a JOIN staff_accounts staff ON staff.id=a.reviewed_by
         JOIN vehicle_variants vv ON vv.id=a.vehicle_variant_id JOIN vehicles v ON v.id=vv.vehicle_id
         JOIN manufacturers m ON m.id=v.manufacturer_id LEFT JOIN product_variants pv ON pv.id=a.product_variant_id
         WHERE a.product_id=$1 AND a.vehicle_variant_id=$2 AND a.product_variant_id IS NOT DISTINCT FROM $3::uuid
           AND ($6 OR NOT (vv.is_demo OR v.is_demo OR m.is_demo OR COALESCE(pv.is_demo,false)))
         ORDER BY sequence_no DESC LIMIT $4 OFFSET $5`,
        [id, query.vehicleVariantId, query.productVariantId ?? null, query.limit+1, query.offset, demoContentEnabled()],
      );
      return page(rows, query);
    });
  }
}

@Controller('v1/staff/products/:id/compatibility')
@UseGuards(SessionGuard)
export class ProductCompatibilityController {
  constructor(private readonly compatibility: ProductCompatibility) {}

  @Get()
  list(@Req() { staff }: SessionRequest, @Param('id') id: string, @Query() query: unknown) {
    requirePermission(staff, 'compatibility.review');
    return this.compatibility.list(validate(canonicalId, id), validate(compatibilityRulesQuery, query));
  }

  @Patch()
  settings(@Req() { staff }: SessionRequest, @Param('id') id: string, @Body() body: unknown) {
    requirePermission(staff, 'compatibility.review');
    requirePermission(staff, 'products.manage');
    return this.compatibility.settings(validate(canonicalId, id), staff.id, validate(compatibilitySettingsInput, body));
  }

  @Post('rules')
  record(@Req() { staff }: SessionRequest, @Param('id') id: string, @Body() body: unknown) {
    requirePermission(staff, 'compatibility.review');
    return this.compatibility.record(validate(canonicalId, id), staff.id, validate(compatibilityRuleInput, body));
  }

  @Get('history')
  history(@Req() { staff }: SessionRequest, @Param('id') id: string, @Query() query: unknown) {
    requirePermission(staff, 'compatibility.review');
    return this.compatibility.history(validate(canonicalId, id), validate(ruleHistoryQuery, query));
  }
}
