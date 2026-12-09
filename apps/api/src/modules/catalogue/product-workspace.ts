import { ensureProductSlug, productSeo } from "./product-seo";
import { publicationFacts, publicationFields, type ProductPublication } from "./product-publication";
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { z } from "zod";
import { Database } from "../../core/database";
import { canonicalId, pageQuery, page } from "../../core/commercial";
import { demoContentEnabled } from "../../core/config";
import { validate } from "../../core/validation";
import { commercialWrite } from "../audit/commercial-write";
import { requirePermission, SessionGuard, type SessionRequest } from "../identity/session.guard";
import { gallery, workspacePatch, type Presentation } from "./presentation";
import { saveSpecifications, searchSpecificationAttributes, specification } from "./specification-attributes";
import { readCategoryAttributes,saveFilterValues,syncLinkedSpecifications } from "./product-attribute-roles";
import { readProductInventory } from "../inventory/product-inventory";
import { readProductPrices } from "../pricing/product-prices";
import { optionComponents } from "./colour-components";
import { mediaUploadPolicy } from "./product-media-policy";
import { limitedStockMax } from "./storefront";
import { storageEnabled } from "./product-storage";
import type { Pool, PoolClient } from "pg";
import type { ShopProduct } from "../website/shop-types";

const selectors = pageQuery.extend({
  q: z.string().max(120).optional(),
  categoryId: canonicalId.optional(),
  brandId: canonicalId.optional(),
  universe: z.string().max(20).optional(),
  subcategory: z.string().trim().max(120).optional(),
  publication: z.enum(["published", "draft"]).optional(),
  availability: z.enum(["in-stock", "limited", "preorder", "unavailable", "unknown"]).optional(),
});
type Connection = Pool | PoolClient;
export async function owner(db: Connection, id: string, lock = false) {
  const {
    rows: [row],
  } = await db.query<{
    name: string;
    description: string | null;
    categoryId: string;
    colourComponents: Record<string,string[]>;
    specifications: z.infer<typeof specification>[];
    presentation: Presentation;
    payload: ShopProduct | null;
    key: string;
    preview: boolean;
  } & ProductPublication>(
    `SELECT p.version,p.name,p.description,${publicationFields},p.category_id AS "categoryId",p.colour_components AS "colourComponents",p.presentation,d.payload,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('attributeId', a.id, 'name', a.name, 'value', s.value, 'visible', s.visible_on_website, 'filterKey', s.filter_key) ORDER BY s.position)
        FROM product_specifications s JOIN product_attribute_definitions a ON a.id=s.attribute_id
        WHERE s.product_id=p.id), '[]'::jsonb) AS specifications, coalesce(d.source_key,p.id::text) AS key,EXISTS(SELECT 1 FROM website_demo_bindings wb WHERE wb.collection=d.collection AND wb.source_key=d.source_key AND wb.section='detail' AND wb.path='/produse/'||p.slug) AS preview
     FROM products p LEFT JOIN frontend_demo_records d ON d.collection='products' AND d.canonical_id=p.id AND p.is_demo
     WHERE p.id=$1 AND (NOT p.is_demo OR $2) ` + (lock ? "FOR UPDATE OF p" : ""),
    [id, demoContentEnabled()],
  );
  if (!row) throw new NotFoundException("Product not found");
  return row;
}
async function choices(
  db: Connection,
  ids: string[] | null,
  filters: z.infer<typeof selectors>,
  demoOnly: boolean,
  exclude?: string,
) {
  const { rows } = await db.query(
    `SELECT c.* FROM (
      SELECT coalesce(d.source_key,p.id::text) AS key,p.id,p.slug,p.name,p.source_sku AS sku,b.name AS brand,cat.name AS category,
        COALESCE(p.presentation->>'subcategory',d.payload->>'subcategoryId') AS subcategory,
        CASE WHEN p.presentation ? 'media' THEN
          (SELECT m.value->>'src' FROM jsonb_array_elements(p.presentation->'media') WITH ORDINALITY m(value,position)
            WHERE m.value->>'role'='product' ORDER BY m.position LIMIT 1)
          ELSE d.payload->>'primaryImage' END AS image,
        coalesce(pr.amount_minor::text,p.demo_price_minor::text) AS price,
        CASE WHEN pr.amount_minor IS NOT NULL THEN pr.compare_at_minor::text
          WHEN p.demo_price_minor IS NOT NULL AND jsonb_typeof(d.payload->'originalPrice')='number'
            THEN d.payload->>'originalPrice' END AS "compareAt",
        p.published_at IS NOT NULL AS published,p.is_demo AS demo,d.source_key IS NOT NULL AS "demoRecommendation",
        (SELECT wb.path FROM website_demo_bindings wb WHERE wb.collection=d.collection
          AND wb.source_key=d.source_key AND wb.section='detail' AND wb.path='/produse/'||p.slug LIMIT 1) AS "websitePath",
        CASE WHEN coalesce(stock.quantity,p.demo_stock_quantity)>${limitedStockMax} THEN 'in-stock'
          WHEN coalesce(stock.quantity,p.demo_stock_quantity)>0 THEN 'limited'
          WHEN coalesce(stock.quantity,p.demo_stock_quantity)=0 THEN
            CASE WHEN p.catalogue_facets->>'allowPreorder'='true' THEN 'preorder' ELSE 'unavailable' END
        END AS availability
      FROM products p JOIN product_categories cat ON cat.id=p.category_id LEFT JOIN product_brands b ON b.id=p.brand_id
      LEFT JOIN frontend_demo_records d ON d.collection='products' AND d.canonical_id=p.id AND p.is_demo
      LEFT JOIN LATERAL (
        SELECT vp.amount_minor,vp.compare_at_minor FROM product_variants v CROSS JOIN LATERAL (
          SELECT h.amount_minor,h.compare_at_minor FROM product_price_history h
          WHERE h.variant_id=v.id AND h.currency='RON' ORDER BY h.recorded_at DESC,h.id DESC LIMIT 1
        ) vp WHERE v.product_id=p.id ORDER BY vp.amount_minor,v.id LIMIT 1
      ) pr ON true
      LEFT JOIN LATERAL (
        SELECT SUM(r.physical_quantity) AS quantity FROM product_variants v JOIN stock_records r ON r.variant_id=v.id
        JOIN business_locations l ON l.id=r.location_id
        WHERE v.product_id=p.id AND l.active AND NOT l.is_demo AND l.capabilities @> '["warehouse"]'::jsonb
      ) stock ON true
      WHERE (NOT p.is_demo OR $1) AND (NOT $9 OR d.source_key IS NOT NULL)
        AND ($2::text[] IS NULL OR coalesce(d.source_key,p.id::text)=ANY($2))
        AND ($10::text IS NULL OR coalesce(d.source_key,p.id::text)<>$10)
        AND strpos(lower(concat_ws(' ',p.name,p.source_sku,p.slug,b.name)),lower($3))>0 AND ($4::uuid IS NULL OR p.category_id=$4)
        AND ($5::uuid IS NULL OR p.brand_id=$5) AND ($6::text IS NULL OR (p.catalogue_facets->'universeIds') ? $6)
    ) c
    WHERE ($11::text IS NULL OR strpos(lower(coalesce(c.subcategory,'')),lower($11))>0)
      AND ($12::text IS NULL OR c.published=($12='published'))
      AND ($13::text IS NULL OR coalesce(c.availability,'unknown')=$13)
    ORDER BY array_position($2,c.key),c.name,c.id LIMIT $7 OFFSET $8`,
    [
      demoContentEnabled(), ids, filters.q ?? "", filters.categoryId ?? null, filters.brandId ?? null, filters.universe ?? null,
      ids ? ids.length : filters.limit + 1, filters.offset, demoOnly, exclude ?? null,
      filters.subcategory || null, filters.publication ?? null, filters.availability ?? null,
    ],
  );
  return rows;
}
function unique(list: string[]) {
  if (new Set(list).size !== list.length) throw new BadRequestException("Duplicate entries");
}

@Controller("v1/staff/products/:id")
@UseGuards(SessionGuard)
export class WorkspaceController {
  constructor(private readonly db: Database) {}
  @Get("choices")
  async search(@Req() { staff }: SessionRequest, @Param("id") raw: string, @Query() query: unknown) {
    requirePermission(staff, "products.read");
    const p = await owner(this.db.pool, validate(canonicalId, raw));
    const filters = validate(selectors, query);
    return page(await choices(this.db.pool, null, filters, !!p.payload, p.key), filters);
  }
  @Get("attribute-choices")
  async attributeChoices(@Req() { staff }: SessionRequest, @Param("id") raw: string, @Query() query: unknown) {
    requirePermission(staff, "products.read");
    const product = await owner(this.db.pool, validate(canonicalId, raw));
    const filters = validate(pageQuery.extend({ q: z.string().trim().max(120).optional() }), query);
    return searchSpecificationAttributes(this.db, product.isDemo, product.categoryId, filters);
  }

  @Get("workspace")
  async read(@Req() { staff }: SessionRequest, @Param("id") raw: string) {
    requirePermission(staff, "products.read");
    const id = validate(canonicalId, raw);
    const product = await owner(this.db.pool, id);
    const { presentation: s, payload: p, key, version, preview, specifications, categoryId, isDemo } = product;
    const media = gallery(p ?? undefined, s);
    const shortDescription = s.shortDescription ?? p?.shortDescription ?? "";
    const empty = { limit: 100, offset: 0 };
    const [related, complementary, history, stock, compatibility, pricing, uploads, categoryAttributes, publicationHistory] = await Promise.all([
      choices(this.db.pool, s.relatedProductIds ?? p?.relatedProductIds ?? [], empty, !!p),
      choices(this.db.pool, s.complementaryProductIds ?? p?.complementaryProductIds ?? [], empty, !!p),
      staff.permissions.includes("products.manage")
        ? this.db.pool.query(
            `SELECT e.action,a.display_name AS actor,e.recorded_at AS at FROM audit_events e JOIN staff_accounts a ON a.id::text=e.actor_id::text WHERE e.resource_id::text=$1 OR e.resource_id::text IN (SELECT id::text FROM product_variants WHERE product_id=$1::uuid) ORDER BY e.recorded_at DESC LIMIT 100`,
            [id],
          )
        : { rows: [] },
      staff.permissions.includes("inventory.read") && staff.permissions.includes("locations.read")
        ? readProductInventory(this.db, staff, id)
        : null,
      staff.permissions.includes("compatibility.review")
        ? this.db.pool.query(
            `SELECT pv.sku,concat_ws(' ',m.name,v.model,vv.label) AS vehicle,a.verdict
        FROM current_compatibility_rules a JOIN product_variants pv ON pv.id=a.product_variant_id JOIN vehicle_variants vv ON vv.id=a.vehicle_variant_id JOIN vehicles v ON v.id=vv.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
        WHERE a.product_id=$1 AND (NOT (pv.is_demo OR vv.is_demo OR v.is_demo OR m.is_demo) OR $2) ORDER BY a.product_variant_id,a.vehicle_variant_id`,
            [id, demoContentEnabled()],
          )
        : { rows: [] },
      staff.permissions.includes("pricing.read") ? readProductPrices(this.db, id, p?.originalPrice) : null,
      this.db.pool.query(
        "SELECT 'managed/'||id AS src,width,height,bytes,filename FROM product_media_uploads WHERE product_id=$1 AND completed_at IS NOT NULL",
        [id],
      ),
      readCategoryAttributes(this.db, categoryId, isDemo),
      staff.permissions.includes("products.manage")
        ? this.db.pool.query(
          `SELECT event.action,staff.display_name AS actor,event.recorded_at AS at
           FROM audit_events event JOIN staff_accounts staff ON staff.id=event.actor_id
           WHERE event.resource_id=$1 AND event.action IN ('catalogue.product.publish','catalogue.product.unpublish')
           ORDER BY event.recorded_at DESC, event.id DESC LIMIT 5`, [id],
        )
        : null,
    ]);
    return {
      version,
      selfKey: key,
      seo: productSeo({ name: product.name, slug: product.slug, description: shortDescription || product.description || "" }, s.seo, media),
      publication: { ...publicationFacts(product), history: publicationHistory?.rows ?? null },
      manufacturerPartNumber: s.manufacturerPartNumber ?? "",
      subcategory: s.subcategory ?? p?.subcategoryId ?? "",
      compatibility: compatibility.rows,
      pricing,
      prices: pricing?.rows.filter(row=>row.source==="registry"&&row.currency==="RON")
        .map(row=>({id:row.variantId,price:row.amountMinor,reference:row.referenceMinor})) ?? [],
      shortDescription,
      specifications,
      categoryAttributes,
      media,
      related,
      complementary,
      history: history.rows,
      inventory: stock,
      stock: stock?.locations.flatMap(location => stock.balances
        .filter(balance => balance.locationId === location.id)
        .map(balance => ({sku:balance.sku,location:location.name,quantity:balance.quantity}))) ?? [],
      uploads: uploads.rows,
      count: p?.reviewCount ?? 0,
      rating: p?.averageRating ?? null,
      questions: p?.questions ?? [],
      reviews: p?.reviews ?? [],
      preview,
      upload: storageEnabled(),
      uploadPolicy: mediaUploadPolicy,
    };
  }
  @Patch("workspace")
  async save(@Req() { staff }: SessionRequest, @Param("id") raw: string, @Body() body: unknown) {
    requirePermission(staff, "products.manage");
    const id = validate(canonicalId, raw),
      input = validate(workspacePatch, body);
    return commercialWrite(this.db, staff.id, "catalogue.product." + input.section, id, async (db) => {
      const current = await owner(db, id, true);
      if (current.version !== input.expectedVersion) throw new ConflictException("Product version changed");
      let change: Presentation;
      switch (input.section) {
        case "seo": {
          await ensureProductSlug(db, current, input.slug);
          if (input.overrides.socialImage && !gallery(current.payload ?? undefined, current.presentation)
            .some(image => image.src === input.overrides.socialImage)) {
            throw new BadRequestException("Social sharing image must belong to the product gallery");
          }
          if (input.slug && input.slug !== current.slug)
            await db.query("UPDATE products SET slug=$2 WHERE id=$1", [id, input.slug]);
          change = { seo: input.overrides };
          break;
        }
        case "identity":
          await db.query(
            `UPDATE products SET name=$2,category_id=$3,brand_id=$4,description=$5,catalogue_facets=$6,source_sku=CASE WHEN $7::boolean THEN NULLIF($8,'') ELSE source_sku END WHERE id=$1`,
            [
              id,
              input.name,
              input.categoryId,
              input.brandId,
              input.description,
              JSON.stringify(input.storefront),
              input.sku !== undefined,
              input.sku ?? null,
            ],
          );
          await syncLinkedSpecifications(db,id,input.storefront);
          change = {
            shortDescription: input.shortDescription,
            subcategory: input.subcategory,
            manufacturerPartNumber: input.manufacturerPartNumber,
          };
          break;
        case "relations": {
          unique(input.relatedProductIds);
          unique(input.complementaryProductIds);
          const ids = [...new Set([...input.relatedProductIds, ...input.complementaryProductIds])];
          if (
            ids.includes(current.key) ||
            (await choices(db, ids, { limit: 100, offset: 0 }, !!current.payload)).length !== ids.length
          )
            throw new BadRequestException("Invalid relationship");
          change = {
            relatedProductIds: input.relatedProductIds,
            complementaryProductIds: input.complementaryProductIds,
          };
          break;
        }
        case "filterAttributes":
          await saveFilterValues(db,id,input.key,input.values);
          change = {};
          break;
        case "specifications":
          await saveSpecifications(db, id, current.isDemo, input.specifications);
          change = {};
          break;
        case "variantOption": {
          const { rows } = await db.query<{ value: string }>(
            "SELECT DISTINCT attributes->>($2::text) AS value FROM product_variants WHERE product_id=$1 AND jsonb_typeof(attributes->($2::text))='string'",
            [id, input.key],
          );
          if (!rows.some(row => row.value === input.from)) throw new NotFoundException("Option no longer exists");
          if (input.from === input.to) return { id, version: current.version };
          const normalize = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ro");
          if (rows.some(row => row.value !== input.from && normalize(row.value) === normalize(input.to))) {
            throw new ConflictException("Option value already exists");
          }
          await db.query(
            `UPDATE product_variants SET attributes=jsonb_set(attributes,ARRAY[$2]::text[],to_jsonb($4::text))
             WHERE product_id=$1 AND attributes->>($2::text)=$3`,
            [id, input.key, input.from, input.to],
          );
          change = {};
          if (input.key === "colour") {
            const components = optionComponents([input.from], current.colourComponents)[input.from];
            const mapping = { ...current.colourComponents, [input.to]: components };
            delete mapping[input.from];
            await db.query("UPDATE products SET colour_components=$2 WHERE id=$1", [id, JSON.stringify(mapping)]);
            change.media = gallery(current.payload ?? undefined, current.presentation).map(image => ({
              ...image, colours: image.colours.map(colour => colour === input.from ? input.to : colour),
            }));
          }
          break;
        }
        case "media": {
          const original = gallery(current.payload ?? undefined, { banner: current.presentation.banner });
          const { rows } = await db.query(
            "SELECT 'managed/'||id AS src FROM product_media_uploads WHERE product_id=$1 AND completed_at IS NOT NULL",
            [id],
          );
          const allowed = new Set([...original, ...rows].map((i) => i.src));
          const colours = await db.query(
            "SELECT DISTINCT attributes->>'colour' AS colour FROM product_variants WHERE product_id=$1",
            [id],
          );
          unique(input.media.map((i) => i.src));
          unique(input.media.flatMap((i) => i.colours));
          if (
            input.media.filter((i) => i.role === "banner").length > 1 ||
            input.media.some(
              (i) =>
                !allowed.has(i.src) ||
                i.colours.some((c) => i.role === "banner" || !colours.rows.some((r) => r.colour === c)),
            )
          )
            throw new BadRequestException("Invalid gallery association");
          const seo = current.presentation.seo;
          change = { media: input.media };
          if (seo?.socialImage && !input.media.some(item => item.src === seo.socialImage)) {
            change.seo = { ...seo, socialImage: null };
          }
          break;
        }
      }
      const {
        rows: [result],
      } = await db.query(
        "UPDATE products SET presentation=presentation||$2::jsonb,version=version+1 WHERE id=$1 RETURNING id,version",
        [id, JSON.stringify(change)],
      );
      return result;
    });
  }
}
