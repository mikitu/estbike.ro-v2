import type { Database } from '../../core/database';
import { vehicleSpecifications } from '../vehicles/showroom-specifications';
import type { VehicleEntry, VehicleVariant, UniverseId } from './models';

type Row = {
  id:string; model:string; slug:string; universe:UniverseId; discipline:string|null; brand:string;
  manufacturer:string; universes:UniverseId[]; logo_only:boolean; image:string; technical_specs:Record<string,unknown>;
  years:number[]; variant:string|null; model_year:number|null; label:string; variant_image:string|null;
  specifications:Record<string,unknown>|null; listing:string|null;
  public_description?:string; photos?:string[];
  options?:{id:string;label:string;colour:string;image:string;year:number|null}[];
};

// Keep operational content independent of the development fixtures and private model profiles.
export async function publishedShowroom(database: Database, path?: [string,string]) {
  const {rows} = await database.pool.query<Row>(`
    SELECT v.id,v.model,v.slug,v.universe,v.discipline,v.technical_specs,m.slug AS brand,m.universes,
      coalesce(nullif(m.profile->>'displayName',''),m.name) AS manufacturer,coalesce(a.id,logo.id) AS image,a.id IS NULL AS logo_only,
      nullif(btrim(v.profile->>'publicDescription'),'') AS public_description,
      CASE WHEN v.profile ? 'showroomOptions' THEN v.profile->'showroomOptions' END AS options,
      CASE WHEN v.profile ? 'showroomOptions' THEN ARRAY(
        SELECT photo.id FROM showroom_assets photo
        WHERE photo.vehicle_id=v.id AND photo.kind='image' AND photo.visibility='public'
          AND photo.completed_at IS NOT NULL AND photo.archived_at IS NULL AND photo.superseded_at IS NULL
        ORDER BY photo.id
      ) END AS photos,
      ARRAY(SELECT y.model_year FROM vehicle_model_years y WHERE y.vehicle_id=v.id
        AND NOT EXISTS (SELECT 1 FROM vehicle_variants other WHERE other.vehicle_id=v.id)
        ORDER BY y.model_year DESC) AS years,
      w.id AS variant,w.model_year,w.label,w.specifications,b.id AS variant_image,l.id AS listing
    FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id
    LEFT JOIN showroom_assets a ON a.vehicle_id=v.id AND a.id::text=v.profile->>'assetId'
      AND a.kind='image' AND a.visibility='public' AND a.completed_at IS NOT NULL
      AND a.archived_at IS NULL AND a.superseded_at IS NULL
    LEFT JOIN showroom_assets logo ON v.universe='velo' AND v.profile->>'assetId' IS NULL
      AND v.profile->>'allowBrandLogo'='true' AND logo.manufacturer_id=m.id
      AND logo.id::text=m.profile->>'assetId' AND logo.kind='logo' AND logo.visibility='public'
      AND logo.completed_at IS NOT NULL AND logo.archived_at IS NULL AND logo.superseded_at IS NULL
    LEFT JOIN vehicle_variants w ON w.vehicle_id=v.id AND NOT w.is_demo AND w.publication_state='published'
    LEFT JOIN showroom_assets b ON b.variant_id=w.id AND b.id=w.asset_id AND b.kind='image'
      AND b.visibility='public' AND b.completed_at IS NOT NULL AND b.archived_at IS NULL AND b.superseded_at IS NULL
    LEFT JOIN vehicle_listings l ON l.variant_id=w.id AND NOT l.is_demo AND l.publication_state='published'
      AND (l.valid_until IS NULL OR l.valid_until >= (now() AT TIME ZONE 'Europe/Bucharest')::date)
    WHERE (a.id IS NOT NULL OR logo.id IS NOT NULL) AND NOT v.is_demo AND NOT m.is_demo AND m.published_at IS NOT NULL AND m.archived_at IS NULL
      AND v.published_at IS NOT NULL AND v.archived_at IS NULL
      AND ($1::text IS NULL OR (m.slug=$1 AND v.slug=$2))
    ORDER BY v.id,w.model_year DESC,w.id`,path ?? [null,null]);
  const models = new Map<string,Row[]>();
  for(const row of rows){
    if(!models.has(row.id)) models.set(row.id,[]);
    models.get(row.id)!.push(row);
  }
  return Array.from(models.values(),projectModel);
}

function projectModel(rows:Row[]):VehicleEntry {
  const row=rows[0];
  const {universe,manufacturer,model,id}=row;
  const specs=(values:Row['specifications'])=>{
    const result: Record<string,string|number>={};
    for(const {key} of vehicleSpecifications[universe]){
      const value=values?.[key];
      if(typeof value==='number'||typeof value==='string') result[key]=value;
    }
    return result;
  };
  const discipline=row.discipline?.toLowerCase()??'';
  const typeId=universe==='atv-ssv'?(discipline==='utv'?'utv':'atv'):
    universe==='moto'?(discipline==='scuter'?'scuter':'motocicleta'):universe;
  const segment=({naked:'street',scuter:'urban',cross:'off-road',enduro:'off-road'} as Record<string,string>)[discipline]??discipline;
  const image='showroom/'+row.image;
  const gallery = [...new Set([image,...(row.photos??[]).map(id=>'showroom/'+id)])];
  // Only render approved options with an accessible photo belonging to this model.
  const options = Array.isArray(row.options) ? row.options.filter(option =>
    option && typeof option.label==='string' && typeof option.colour==='string'
    && gallery.includes('showroom/'+option.image)) : [];
  const byVariant = new Map(options.map(option=>[option.id,option]));
  const variants:VehicleVariant[]=rows.map(r=>({
    id:r.variant??id,version:r.label??model,colour:byVariant.get(r.variant??'')?.colour??'',year:r.model_year?.toString()??(r.years.join(' / ')||'An neconfirmat'),
    image:r.variant_image?'showroom/'+r.variant_image:'showroom/'+(byVariant.get(r.variant??'')?.image??row.image),specs:specs(r.specifications),
    mode:'enquiry_only',availability:'confirm',locationIds:[],
  }));
  // Undated sizes are enquiry-only choices, never sale listings.
  const undated=options.filter(option=>option.year===null);
  if (undated.length && !row.variant) variants.length=0;
  for (const option of undated) variants.push({
    id:option.id,version:option.label,colour:option.colour,year:'An neconfirmat',
    image:'showroom/'+option.image,specs:specs(row.technical_specs),
    mode:'enquiry_only',availability:'confirm',locationIds:[],
  });
  const brand={id:row.brand,slug:row.brand,name:manufacturer,universeIds:row.universes,description:'',relationship:'pending' as const};
  return {
    brand,
    definition:{id,canonicalId:id,brandId:brand.id,slug:row.slug,universe,typeId,type:typeId==='motocicleta'?'motocicletă':typeId,
      manufacturer,model,segment,year:variants[0].year,image,gallery,accessoryIds:[],verified:false,
      description:row.logo_only?'Fotografia modelului nu este disponibilă. Imaginea prezintă sigla producătorului.':
        row.public_description || 'Fotografie ilustrativă. Confirmă echiparea și culoarea cu echipa EST BIKE.',
      specs:specs(row.technical_specs)},
    listing:{id:row.listing??id,definitionId:id,mode:'enquiry_only',variants,primaryVariantId:variants[0].id,isDemo:false},
  };
}
