import { z } from "zod";
import type { PoolClient } from "pg";
import type { Database } from "../../core/database";
import type { StorefrontFields } from "./storefront";
import { label } from "../../core/commercial";

export const filterKey = z.enum(["productTypes", "materials", "ridingStyles"]);
export type FilterKey = z.infer<typeof filterKey>;
export const filterValues = z.array(label).max(30);
export const filterNames: Record<FilterKey, string> = {
  productTypes: "Tip",
  materials: "Material",
  ridingStyles: "Utilizare",
};

export const categoryAttribute = z.object({
  name: z.string(),
  attributeId: z.uuid().nullable(),
  filterKey: filterKey.nullable(),
  values: filterValues,
  uses: z.array(z.enum(["specification", "filter"])),
  dataType: z.enum(["text", "list"]),
});

export async function readCategoryAttributes(database: Database, categoryId: string, isDemo: boolean) {
  const {
    rows: [row],
  } = await database.pool.query<{
    definitions: { id: string; name: string; key: string }[];
    filters: Record<FilterKey, string[]>;
  }>(
    `WITH scope AS (
    SELECT id,catalogue_facets FROM products WHERE category_id=$1 AND is_demo=$2
  ), definitions AS (
    SELECT DISTINCT a.id,a.name,a.name_key AS key FROM scope JOIN product_specifications s ON s.product_id=scope.id
    JOIN product_attribute_definitions a ON a.id=s.attribute_id
  ), used_filters AS (
    SELECT facet.key, choices.value FROM scope CROSS JOIN LATERAL jsonb_each(catalogue_facets) facet
    CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN facet.key IN ('productTypes','materials','ridingStyles')
      AND jsonb_typeof(facet.value)='array' THEN facet.value ELSE '[]'::jsonb END) AS choices(value)
  ), values_by_key AS (
    SELECT key,to_jsonb((array_agg(DISTINCT value ORDER BY value))[1:30]) AS options FROM used_filters GROUP BY key
  )
  SELECT COALESCE((SELECT jsonb_agg(d ORDER BY d.name) FROM definitions d),'[]'::jsonb) AS definitions,
    COALESCE((SELECT jsonb_object_agg(key,options) FROM values_by_key),'{}'::jsonb) AS filters`,
    [categoryId, isDemo],
  );
  const keys = Object.entries(filterNames) as [FilterKey, string][];
  const presented = new Set<string>();
  const items: z.infer<typeof categoryAttribute>[] = [];
  for (const [filter, name] of keys) {
    const definition = row.definitions.find((item) => item.key === name.toLowerCase());
    const values = row.filters[filter] ?? [];
    if (!values.length) continue;
    if (definition) presented.add(definition.id);
    items.push({
      name: definition?.name ?? name,
      attributeId: definition?.id ?? null,
      filterKey: filter,
      values,
      uses: definition ? ["specification", "filter"] : ["filter"],
      dataType: "list",
    });
  }
  for (const definition of row.definitions)
    if (!presented.has(definition.id)) {
      items.push({
        name: definition.name,
        attributeId: definition.id,
        filterKey: null,
        values: [],
        uses: ["specification"],
        dataType: "text",
      });
    }
  return items.sort((a, b) => a.name.localeCompare(b.name, "ro"));
}

export async function saveFilterValues(db: PoolClient, id: string, key: FilterKey, values: string[]) {
  const {
    rows: [row],
  } = await db.query<{ values: string[] }>(
    `
    WITH parent AS (SELECT category_id,is_demo FROM products WHERE id=$1),
    submitted AS (SELECT DISTINCT ON (product_attribute_key(label)) label,product_attribute_key(label) AS normal,ordinality
      FROM unnest($3::text[]) WITH ORDINALITY AS item(label,ordinality)
      ORDER BY product_attribute_key(label),ordinality),
    known AS (SELECT DISTINCT ON (product_attribute_key(choice)) choice,product_attribute_key(choice) AS normal
      FROM products p JOIN parent q USING (category_id,is_demo)
      CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(p.catalogue_facets->$2::text,'[]'::jsonb)) v(choice)
      ORDER BY product_attribute_key(choice), (p.id=$1) DESC, choice)
    SELECT COALESCE(array_agg(COALESCE(known.choice,submitted.label) ORDER BY submitted.ordinality),'{}'::text[]) AS values
    FROM submitted LEFT JOIN known USING(normal)`,
    [id, key, values],
  );
  await db.query(
    "UPDATE products SET catalogue_facets=jsonb_set(catalogue_facets,ARRAY[$2::text],to_jsonb($3::text[]),true) WHERE id=$1",
    [id, key, row.values],
  );
  if (row.values.length) {
    await db.query("UPDATE product_specifications SET value=$3 WHERE product_id=$1 AND filter_key=$2", [
      id,
      key,
      row.values.join(", "),
    ]);
  } else {
    await db.query("UPDATE product_specifications SET filter_key=NULL WHERE product_id=$1 AND filter_key=$2", [
      id,
      key,
    ]);
  }
  return row.values;
}

export async function syncLinkedSpecifications(db: PoolClient, id: string, fields: StorefrontFields) {
  const values = Object.fromEntries(filterKey.options.map((key) => [key, fields[key].join(", ")]));
  await db.query(
    `UPDATE product_specifications SET value=COALESCE(NULLIF($2::jsonb->>filter_key,''),value),
    filter_key=CASE WHEN NULLIF($2::jsonb->>filter_key,'') IS NULL THEN NULL ELSE filter_key END
    WHERE product_id=$1 AND filter_key IS NOT NULL`,
    [id, JSON.stringify(values)],
  );
}
