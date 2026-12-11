import { z } from 'zod';
import { attributes, label, slug } from '../../core/commercial';
import type { Database } from '../../core/database';
import { demoModelContent, demoVehicleAvailability, demoVehicleEditorial, demoVehiclePrice } from './showroom-contract';

const image = demoModelContent.shape.gallery.element;
const sourceModel = z.object({
  brandId:slug,slug,segment:label.optional(),specs:attributes.optional(),
  gallery:demoModelContent.shape.gallery,detail:z.unknown().optional(),
  oemAccessoryIds:z.array(slug).optional(),accessoryIds:z.array(slug).optional(),
});
const sourceVariant = z.object({
  version:label,colour:label,image:image.optional(),availability:demoVehicleAvailability,price:demoVehiclePrice.optional(),
});
const sourceProduct = z.object({
  slug,name:label,primaryImage:image.optional(),price:z.number().int().nonnegative(),
  currency:demoVehiclePrice.shape.currency,
});
const listingPrice = z.object({listing:z.object({price:demoVehiclePrice.optional()})});

export async function showroomDemonstration(database:Database,modelId:string) {
  const {rows:[fixture]}=await database.pool.query<{source_key:string;payload:unknown}>(`
    SELECT source_key,payload FROM frontend_demo_records
    WHERE collection='vehicles' AND canonical_id=$1 LIMIT 1`,[modelId]);
  const model=sourceModel.safeParse(fixture?.payload);
  if (!model.success) return;

  const { brandId,slug:modelSlug,segment,specs,gallery,oemAccessoryIds,accessoryIds }=model.data;
  const detail=demoVehicleEditorial.safeParse(model.data.detail).data;
  if (!detail) return {cover:gallery[0],content:undefined};
  const [{rows:[commercial]},{rows:[brand]},{rows:variants},{rows:products}]=await Promise.all([
    database.pool.query<{payload:unknown}>(`SELECT payload FROM frontend_demo_records
      WHERE collection='vehicle-listings' AND canonical_id=$1 LIMIT 1`,[modelId]),
    database.pool.query<{logo:unknown}>(`SELECT payload->>'logo' AS logo FROM frontend_demo_records
      WHERE collection='manufacturers' AND source_key=$1`,[brandId]),
    database.pool.query<{id:string;listingId:string|null;year:number;version:string;payload:unknown}>(`
      SELECT v.id,l.id AS "listingId",v.model_year AS year,v.label AS version,snapshot.payload->'variant' AS payload
      FROM vehicle_variants v JOIN frontend_demo_records snapshot ON snapshot.canonical_id=v.id AND snapshot.collection='vehicle-variants'
      LEFT JOIN vehicle_listings l ON l.variant_id=v.id AND l.is_demo
      WHERE v.vehicle_id=$1 AND v.is_demo ORDER BY snapshot.ordinal`,[modelId]),
    database.pool.query<{id:string;payload:unknown}>(`
      SELECT p.id,snapshot.payload FROM frontend_demo_links link
      JOIN frontend_demo_records snapshot ON (snapshot.collection,snapshot.source_key)=(link.to_collection,link.to_key)
      JOIN products p ON p.id=snapshot.canonical_id AND p.is_demo
      WHERE link.from_collection='vehicles' AND link.from_key=$1 AND link.relationship='accessory'
        AND link.to_collection='products'`,[fixture.source_key]),
  ]);
  const parentPrice=listingPrice.safeParse(commercial?.payload).data?.listing.price;
  const requestedSlugs=oemAccessoryIds??accessoryIds??[];
  const accessories=new Map(products.flatMap(({id,payload})=>{
    const product=sourceProduct.safeParse(payload);
    if (!product.success) return [];
    const { slug:productSlug,name,primaryImage,price,currency }=product.data;
    return [[productSlug,{id,slug:productSlug,name,image:primaryImage,price:{amount:price,currency}}] as const];
  }));
  return {
    segment,specs,cover:gallery[0],
    content:{
      ...detail,gallery,brandLogo:image.safeParse(brand?.logo).data,publicPath:`/vehicule/${brandId}/${modelSlug}`,
      variants:variants.flatMap(({payload,...row})=>{
        const vehicle=sourceVariant.safeParse(payload);
        if (!vehicle.success) return [];
        return [{...vehicle.data,...row,price:vehicle.data.price??parentPrice}];
      }),
      accessories:[...new Set(requestedSlugs)].flatMap(key=>{
        const accessory=accessories.get(key);
        return accessory?[accessory]:[];
      }),
    } satisfies z.infer<typeof demoModelContent>,
  };
}
