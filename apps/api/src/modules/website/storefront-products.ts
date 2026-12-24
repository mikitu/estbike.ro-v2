import { optionComponents, type ColourComponents } from '../catalogue/colour-components';
import { projectPresentation, type Presentation } from '../catalogue/presentation';
import type { Database } from '../../core/database';
import { catalogueAvailability, storefrontFieldsOf, type StorefrontFields } from '../catalogue/storefront';
import type { ShopCategory, ProductBrand } from './models';
import type { ShopProduct } from './shop-types';

type ImportedVariant = {
  id: string; sku: string; size: string | null; colour: string | null;
  price: string | null; quantity: number | null;
};
type ImportedRow = {
  key: string; name: string; sku:string|null; presentation:Presentation; description:string|null; category: ShopCategory; brand: ProductBrand | null;
  specifications: Record<string, string> | null;
  fields: Partial<StorefrontFields>; colourComponents: ColourComponents;
  price: string | null; compareAt: string | null; quantity: string | null;
  variants: ImportedVariant[];
};

export async function importedProducts(database: Database, fixtures: readonly { key: string; payload: ShopProduct }[]) {
  if (!fixtures.length) return { products: [], categories: [], brands: [] };
  const { rows } = await database.pool.query<ImportedRow>(`
    WITH selected AS (
      SELECT d.source_key AS key, p.id, p.name, p.source_sku AS sku, p.specifications_initialized, p.description, p.presentation, p.colour_components, p.catalogue_facets AS fields,
        jsonb_build_object('id', c.slug, 'name', c.name) AS category,
        CASE WHEN b.id IS NOT NULL THEN jsonb_build_object('id', b.slug, 'name', b.name) END AS brand
      FROM frontend_demo_records d
      JOIN products p ON p.id = d.canonical_id AND p.is_demo
      JOIN product_categories c ON c.id = p.category_id LEFT JOIN product_brands b ON b.id = p.brand_id
      WHERE d.collection = 'products' AND d.source_key = ANY($1)
    ), variants AS (
      SELECT v.id, v.product_id, v.sku, v.attributes->>'size' AS size, v.attributes->>'colour' AS colour,
        prices.amount_minor, prices.compare_at_minor, stock.quantity
      FROM selected s JOIN product_variants v ON v.product_id = s.id
      LEFT JOIN LATERAL (
        SELECT amount_minor, compare_at_minor FROM product_price_history
        WHERE variant_id = v.id AND currency = 'RON' ORDER BY recorded_at DESC, id DESC LIMIT 1
      ) prices ON true
      LEFT JOIN LATERAL (
        SELECT SUM(r.physical_quantity) AS quantity FROM stock_records r
        JOIN business_locations l ON l.id = r.location_id
        WHERE r.variant_id = v.id AND l.active AND l.capabilities @> '["warehouse"]'::jsonb
          AND NOT l.is_demo
      ) stock ON true
    ), variant_summary AS (
      SELECT product_id,
        (array_agg(amount_minor ORDER BY amount_minor, id) FILTER (WHERE amount_minor IS NOT NULL))[1]::text AS price,
        (array_agg(compare_at_minor ORDER BY amount_minor, id) FILTER (WHERE amount_minor IS NOT NULL))[1]::text AS "compareAt",
        SUM(quantity)::text AS quantity,
        jsonb_agg(jsonb_build_object(
          'id', id, 'sku', sku, 'size', size, 'colour', colour, 'price', amount_minor::text, 'quantity', quantity
        ) ORDER BY sku) AS variants
      FROM variants
      GROUP BY product_id
    )
    SELECT s.key, s.name, s.sku, s.presentation, s.description, s.category, s.brand, s.fields, s.colour_components AS "colourComponents", entry.price,
      CASE WHEN s.specifications_initialized THEN COALESCE((
        SELECT json_object_agg(a.name, ps.value ORDER BY ps.position)
        FROM product_specifications ps JOIN product_attribute_definitions a ON a.id=ps.attribute_id
        WHERE ps.product_id=s.id AND ps.visible_on_website
      ), '{}'::json) END AS specifications,
      entry."compareAt", entry.quantity, COALESCE(entry.variants, '[]'::jsonb) AS variants
      FROM selected s
      LEFT JOIN variant_summary entry ON entry.product_id = s.id`, [fixtures.map(({ key }) => key)]);
  const byKey = new Map(rows.map(row => [row.key, row]));
  const products = fixtures.map(({ key, payload }) => {
    const row = byKey.get(key);
    return row ? projectProduct(projectPresentation(payload,row.presentation,row.description), row) : payload;
  });
  return {
    products,
    categories: [...new Map(rows.map(row => [row.category.id, row.category])).values()],
    brands: [...new Map(rows.flatMap(row => row.brand ? [[row.brand.id, row.brand] as const] : [])).values()],
  };
}

function projectProduct(product: ShopProduct, row: ImportedRow): ShopProduct {
  const fields = storefrontFieldsOf(row.fields);
  const variantsBySku = new Map(row.variants.map(variant => [variant.sku, variant]));
  const values = (key: 'size' | 'colour') => [...new Set(row.variants.map(variant => variant[key]).filter(value => value !== null))];
  const colours = row.variants.length ? values('colour') : product.colours;
  const filterColours = [...new Set(Object.values(optionComponents(colours, row.colourComponents)).flat())];
  const stock = row.quantity === null ? product.stockQuantity : Number(row.quantity);
  const price = row.price === null ? product.price : Number(row.price);
  const originalPrice = row.price === null ? product.originalPrice : row.compareAt === null ? undefined : Number(row.compareAt);
  const originalSkus = new Set(product.variants.map(variant => variant.sku));
  const newVariants = row.variants.filter(variant => !originalSkus.has(variant.sku)).map(variant => ({
    id: variant.id, sku: variant.sku, size: variant.size ?? undefined, colour: variant.colour ?? undefined,
    image: product.variantImages[variant.colour ?? ''],
    price: variant.price === null ? price : Number(variant.price),
    stockQuantity: variant.quantity ?? 0,
    availability: catalogueAvailability(variant.quantity ?? 0, fields.allowPreorder),
  }));
  return {
    ...product, specifications: row.specifications ?? product.specifications, sku:row.sku??'', name: row.name, categoryId: row.category.id, brandId: row.brand?.id ?? '',
    universeIds: fields.universeIds, materials: fields.materials,
    attributes: { ...product.attributes, tip: fields.productTypes, stil: fields.ridingStyles },
    sizes: row.variants.length ? values('size') : product.sizes, colours, filterColours,
    price, originalPrice, stockQuantity: stock, availability: catalogueAvailability(stock, fields.allowPreorder),
    discountPercentage: originalPrice && originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0,
    variants: [...product.variants.map(variant => {
      const current = variantsBySku.get(variant.sku);
      if (!current) return variant;
      const quantity = current.quantity ?? variant.stockQuantity;
      return { ...variant, image: row.presentation.media ? product.variantImages[current.colour ?? ''] : variant.image, size: current.size ?? undefined, colour: current.colour ?? undefined, stockQuantity: quantity,
        price: current.price === null ? variant.price : Number(current.price), availability: catalogueAvailability(quantity, fields.allowPreorder) };
    }), ...newVariants],
  };
}
