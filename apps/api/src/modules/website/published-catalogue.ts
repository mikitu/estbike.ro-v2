import type { Database } from '../../core/database';
import { shopListing } from './listings';
import type { Params, ShopCategory, ProductBrand } from './models';
import type { ShopProduct } from './shop-types';

type Row = {
  id: string; slug: string; name: string; sku: string; description: string;
  brand: string; brand_name: string; category: string; category_name: string;
  published: Date; photo: string | null; kind: string | null;
  specs: Record<string,string> | null;
  variants: {id:string; sku:string; size?:string; gtin?:string}[];
};

// Catalogue publication is independent of sale eligibility. Never infer inventory from supplier data.
export async function publishedCatalogue(database: Database, path: string, params: Params) {
  const slug = /^\/produse\/([a-z0-9-]+)$/.exec(path)?.[1];
  const category = /^\/echipamente\/(biciclete|piese-consumabile)$/.exec(path)?.[1];
  if (!slug && !((category || path === '/echipamente') &&
    (params.univers === 'velo' || (category === 'biciclete' && !params.univers)))) return;

  const {rows} = await database.pool.query<Row>(`
    SELECT p.id,p.slug,p.name,p.source_sku AS sku,p.published_at AS published,
      CASE WHEN $1::text IS NOT NULL THEN p.description ELSE '' END AS description,
      p.catalogue_facets#>>'{productTypes,0}' AS kind,
      b.slug AS brand,b.name AS brand_name,c.slug AS category,c.name AS category_name,
      'managed/' || m.id AS photo,v.variants,
      CASE WHEN $1 IS NOT NULL THEN (
        SELECT json_object_agg(a.name,s.value ORDER BY s.position)
        FROM product_specifications s JOIN product_attribute_definitions a ON a.id=s.attribute_id
        WHERE s.product_id=p.id AND s.visible_on_website AND NOT a.is_demo
      ) END AS specs
    FROM products p JOIN product_categories c ON c.id=p.category_id
    JOIN product_brands b ON b.id=p.brand_id
    JOIN LATERAL (
      SELECT json_agg(json_strip_nulls(json_build_object('id',id,'sku',sku,'gtin',gtin,
        'size',attributes->>'size')) ORDER BY sku) AS variants
      FROM product_variants WHERE product_id=p.id AND NOT is_demo
    ) v ON v.variants IS NOT NULL
    LEFT JOIN product_media_uploads m ON m.product_id=p.id AND m.completed_at IS NOT NULL
      AND 'managed/' || m.id=p.presentation#>>'{media,0,src}'
    WHERE NOT p.is_demo AND p.published_at IS NOT NULL AND ($1 IS NULL OR p.slug=$1)
      AND p.catalogue_facets->'universeIds' ? 'velo'
      AND (b.slug,c.slug) IN (('cube','biciclete'),('shimano','piese-consumabile'))
    ORDER BY m.id IS NULL,p.name,p.slug`, [slug ?? null]);
  if (!rows.length) return;

  const brands = new Map<string,ProductBrand>();
  const categories = new Map<string,ShopCategory>();
  const products = rows.map((r): ShopProduct => {
    brands.set(r.brand,{id:r.brand,name:r.brand_name});
    categories.set(r.category,{id:r.category,name:r.category_name});
    const variants = r.variants.map(v => ({...v,price:0,stockQuantity:0,availability:'unavailable' as const}));
    const date = r.published.toISOString();
    return {
      id:r.id,slug:r.slug,name:r.name,sku:r.sku,brandId:r.brand,categoryId:r.category,
      subcategoryId:r.category,universeIds:['velo'],shortDescription:[r.kind,r.sku].filter(Boolean).join(' · '),
      description:r.description ?? '',specifications:r.specs ?? {},attributes:{},materials:[],colours:[],
      sizes:[...new Set(variants.flatMap(v => v.size ? [v.size] : []))],variants,
      primaryImage:r.photo ?? '',imageAltText:r.name,galleryImages:r.photo ? [{src:r.photo,alt:r.name}] : [],
      variantImages:{},price:0,currency:'RON',vatRate:0,stockQuantity:0,availability:'unavailable',
      isNew:false,isBestseller:false,isFeatured:false,discountPercentage:0,compatibility:[],
      averageRating:0,reviewCount:0,reviews:[],questions:[],relatedProductIds:[],complementaryProductIds:[],
      recommendedProductIds:[],createdAt:date,updatedAt:date,publicationStatus:'published',isDemo:false,catalogueOnly:true,
    };
  });
  const common = {path,isDemo:false,redirectTo:null};
  if (slug) return {...common,kind:'content',template:'app/produse/[slug]/page.tsx',data:{},listing:null,
    sections:[{section:'detail',collection:'products',key:slug,payload:products[0]},
      {section:'product-brand',collection:'product-brands',key:rows[0].brand,payload:brands.get(rows[0].brand)}]};
  const listing = shopListing({products,categories:[...categories.values()],brands:[...brands.values()],
    universes:[{slug:'velo',name:'Biciclete',shortName:'Velo'}],vehicles:[],serviceParts:[]},path,params,category);
  return {...common,kind:'shop',template:'app/echipamente/page.tsx',data:{category},sections:[],listing};
}
