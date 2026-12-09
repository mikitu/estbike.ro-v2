import { BadRequestException } from "@nestjs/common";
import type { PoolClient } from "pg";
import { filterKey, filterNames, saveFilterValues, type FilterKey } from "./product-attribute-roles";
import { z } from "zod";
import { canonicalId, label, page, type PageQuery } from "../../core/commercial";
import type { Database } from "../../core/database";

export const attributeChoice = z.strictObject({ id: canonicalId, name: label });
export const specificationInput = z.strictObject({
  attributeId: canonicalId.optional(),
  name: label,
  value: z.string().trim().min(1).max(1000),
  visible: z.boolean().optional(),
});
export const specification = specificationInput.extend({
  attributeId: canonicalId,
  visible: z.boolean(),
  filterKey: filterKey.nullable(),
});

export async function searchSpecificationAttributes(
  database: Database,
  isDemo: boolean,
  categoryId: string,
  filters: PageQuery & { q?: string },
) {
  const { rows } = await database.pool.query<z.infer<typeof attributeChoice>>(
    `SELECT a.id, a.name FROM product_attribute_definitions a
     WHERE is_demo=$1 AND strpos(name_key, product_attribute_key($2))>0
     ORDER BY (name_key=product_attribute_key($2)) DESC,
       EXISTS(SELECT 1 FROM product_specifications s JOIN products p ON p.id=s.product_id
         WHERE s.attribute_id=a.id AND p.category_id=$5 AND p.is_demo=$1) DESC,
       (strpos(name_key, product_attribute_key($2))=1) DESC, name_key
     LIMIT $3 OFFSET $4`,
    [isDemo, filters.q ?? "", filters.limit + 1, filters.offset, categoryId],
  );
  return page(rows, filters);
}

export async function saveSpecifications(
  db: PoolClient,
  productId: string,
  isDemo: boolean,
  items: z.infer<typeof specificationInput>[],
) {
  const { rows: normalized } = await db.query<{ key: string; position: number }>(
    "SELECT product_attribute_key(name) AS key, (ordinality-1)::int AS position FROM unnest($1::text[]) WITH ORDINALITY AS input(name, ordinality) ORDER BY key",
    [items.map(({ name }) => name)],
  );
  if (normalized.some(({ key }) => !key) || new Set(normalized.map(({ key }) => key)).size !== items.length) {
    throw new BadRequestException("Each attribute can be associated once per product");
  }

  // Lock definitions in the same order across concurrent saves for different products.
  const { rows: definitions } = await db.query<{ id: string; key: string }>(
    `INSERT INTO product_attribute_definitions (is_demo, name)
     SELECT $1, input.name FROM unnest($2::text[]) AS input(name) ORDER BY product_attribute_key(input.name)
     ON CONFLICT (is_demo, name_key) DO UPDATE SET name = product_attribute_definitions.name
     RETURNING id, name_key AS key`,
    [isDemo, normalized.map(({ position }) => items[position].name)],
  );
  const ids = new Map(definitions.map(({ key, id }) => [key, id]));
  const {
    rows: [product],
  } = await db.query<{ facets: Partial<Record<FilterKey, string[]>> }>(
    "SELECT catalogue_facets AS facets FROM products WHERE id=$1",
    [productId],
  );
  const { rows: previous } = await db.query<{
    id: string;
    value: string;
    visible: boolean;
    filter: FilterKey | null;
  }>(
    `SELECT attribute_id AS id,value,visible_on_website AS visible,filter_key AS filter
     FROM product_specifications WHERE product_id=$1`,
    [productId],
  );
  const prior = new Map(previous.map((row) => [row.id, row]));
  const keyByName = new Map(
    Object.entries(filterNames).map(([field, name]) => [name.toLowerCase(), field as FilterKey]),
  );
  const normalize = (value: string) =>
    value
      .trim()
      .toLocaleLowerCase("ro")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/\s+/g, " ");
  const associations = [];
  for (const { key, position } of normalized) {
    const input = items[position],
      id = ids.get(key);
    if (!id || (input.attributeId && input.attributeId !== id)) {
      throw new BadRequestException("The selected attribute does not match the catalogue");
    }
    const old = prior.get(id),
      candidate = keyByName.get(key);
    let filter = old?.filter ?? null,
      value = input.value;
    if (filter && old && input.value !== old.value) {
      if (input.value.length > 120)
        throw new BadRequestException("A catalogue filter value is limited to 120 characters");
      value = (await saveFilterValues(db, productId, filter, [input.value])).join(", ");
    } else if (!filter && candidate) {
      const existing = product.facets[candidate]?.join(", ");
      if (existing && normalize(input.value) === normalize(existing)) {
        filter = candidate;
        value = existing;
      }
    }
    associations.push({ id, value, position, filter, visible: input.visible ?? old?.visible ?? true });
  }

  await db.query("DELETE FROM product_specifications WHERE product_id=$1", [productId]);
  await db.query(
    `INSERT INTO product_specifications (product_id, attribute_id, value, position, filter_key, visible_on_website)
     SELECT $1, row.id, row.value, row.position, row.filter, row.visible
     FROM jsonb_to_recordset($2::jsonb) AS row(id uuid, value text, position integer, filter text, visible boolean)`,
    [productId, JSON.stringify(associations)],
  );
  await db.query("UPDATE products SET specifications_initialized=true WHERE id=$1", [productId]);
}
