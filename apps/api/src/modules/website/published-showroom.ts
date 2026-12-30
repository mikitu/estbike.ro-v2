import type { Database } from '../../core/database';
import { vehicleSpecifications } from '../vehicles/showroom-specifications';
import type { VehicleBrand, VehicleEntry, VehicleVariant, UniverseId } from './models';

type ManufacturerRow = {
  brand:string; manufacturer:string; universes:UniverseId[]; manufacturer_description?:string|null;
  extended?:string|null; country?:string|null; website?:string|null; manufacturer_logo?:string|null;
};

const manufacturerColumns = `m.slug AS brand,m.universes,m.description AS manufacturer_description,
      coalesce(nullif(btrim(m.profile->>'displayName'),''),m.name) AS manufacturer,
      m.profile->>'extendedDescription' AS extended,m.profile->>'country' AS country,
      m.profile->>'website' AS website,logo.id AS manufacturer_logo`;
const manufacturerLogo = `LEFT JOIN showroom_assets logo ON logo.manufacturer_id=m.id
      AND logo.id::text=m.profile->>'assetId' AND logo.kind='logo' AND logo.visibility='public'
      AND logo.completed_at IS NOT NULL AND logo.archived_at IS NULL AND logo.superseded_at IS NULL`;

function publicBrand(row: ManufacturerRow): VehicleBrand {
  const website=row.website?.trim();
  const url=website && URL.canParse(website) ? new URL(website) : undefined;
  return {
    id:row.brand,slug:row.brand,name:row.manufacturer,universeIds:row.universes,
    description:row.manufacturer_description?.trim() ?? '',extendedDescription:row.extended?.trim() || undefined,
    country:row.country?.trim() || undefined,logo:row.manufacturer_logo ? 'showroom/'+row.manufacturer_logo : undefined,
    officialWebsite:url && ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined,
  };
}

export async function publishedManufacturer(database: Database, slug: string) {
  const {rows:[row]} = await database.pool.query<ManufacturerRow>(`
    SELECT ${manufacturerColumns} FROM manufacturers m ${manufacturerLogo}
    WHERE m.slug=$1 AND NOT m.is_demo AND m.published_at IS NOT NULL AND m.archived_at IS NULL`,[slug]);
  return row && publicBrand(row);
}

type Row = ManufacturerRow & {
  id:string; model:string; slug:string; universe:UniverseId; discipline:string|null;
  logo_only:boolean; image:string; technical_specs:Record<string,unknown>;
  years:number[]; variant:string|null; model_year:number|null; label:string; variant_image:string|null;
  specifications:Record<string,unknown>|null; listing:string|null;
  public_description?:string; photos?:string[];
  options?:{id:string;label:string;colour:string;image:string;year:number|null}[];
};

const publicModels = `
    FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id
    LEFT JOIN showroom_assets a ON a.vehicle_id=v.id AND a.id::text=v.profile->>'assetId'
      AND a.kind='image' AND a.visibility='public' AND a.completed_at IS NOT NULL
      AND a.archived_at IS NULL AND a.superseded_at IS NULL
    ${manufacturerLogo}`;
const visibleModels = `
    WHERE (a.id IS NOT NULL OR (v.universe='velo' AND v.profile->>'assetId' IS NULL
      AND v.profile->>'allowBrandLogo'='true' AND logo.id IS NOT NULL)) AND NOT v.is_demo AND NOT m.is_demo AND m.published_at IS NOT NULL AND m.archived_at IS NULL
      AND v.published_at IS NOT NULL AND v.archived_at IS NULL`;

/** Keep the filter values identical for detailed models and global counts. */
function classify(universe: UniverseId, raw: string | null) {
  const discipline=raw?.toLowerCase()??'';
  const typeId=universe==='atv-ssv'?(discipline==='utv'?'utv':'atv'):
    universe==='moto'?(discipline==='scuter'?'scuter':'motocicleta'):universe;
  const segment=({naked:'street',scuter:'urban',cross:'off-road',enduro:'off-road'} as Record<string,string>)[discipline]??discipline;
  return {universe,typeId,type:typeId==='motocicleta'?'motocicletă':typeId,segment};
}

/** Preserve global filter order and totals without loading other manufacturers' variants. */
export async function publishedShowroomSummary(database: Database) {
  const {rows} = await database.pool.query<Pick<Row,'universe'|'discipline'> & {count:number}>(`
    SELECT v.universe,v.discipline,count(DISTINCT v.id)::int AS count
    ${publicModels}
    ${visibleModels}
    GROUP BY v.universe,v.discipline ORDER BY min(v.id::text COLLATE "C")`);
  return rows.map(row => ({...classify(row.universe,row.discipline),count:row.count}));
}

const modelColumns = `
    SELECT v.id,v.model,v.slug,v.universe,v.discipline,v.technical_specs,${manufacturerColumns},
      coalesce(a.id,logo.id) AS image,a.id IS NULL AS logo_only,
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
        ORDER BY y.model_year DESC) AS years`;

/**
 * The enquiry-only catalogue filters on model specs and variant years. One published
 * variant per year suffices until pagination. Never send these partial rows to clients.
 */
export async function showroomCandidates(database: Database, brand?: string) {
  const {rows} = await database.pool.query<Row>(`
    ${modelColumns},
      w.id AS variant,w.model_year,NULL AS label,NULL AS specifications,
      NULL AS variant_image,NULL AS listing
    ${publicModels}
    LEFT JOIN LATERAL (
      SELECT DISTINCT ON (variant.model_year) variant.id,variant.model_year
      FROM vehicle_variants variant
      WHERE variant.vehicle_id=v.id AND NOT variant.is_demo AND variant.publication_state='published'
      ORDER BY variant.model_year DESC,variant.id
    ) w ON true
    ${visibleModels} AND ($1::text IS NULL OR m.slug=$1)
    ORDER BY v.id,w.model_year DESC,w.id`,[brand ?? null]);
  return groupModels(rows);
}

/** Load complete published details for a model, a page of model IDs, or the demo overlay. */
export async function publishedShowroom(database: Database, path?: [string,string], ids?: string[]) {
  if (ids && !ids.length) return [];
  const {rows} = await database.pool.query<Row>(`
    ${modelColumns},
      w.id AS variant,w.model_year,w.label,w.specifications,b.id AS variant_image,l.id AS listing
    ${publicModels}
    LEFT JOIN vehicle_variants w ON w.vehicle_id=v.id AND NOT w.is_demo AND w.publication_state='published'
    LEFT JOIN showroom_assets b ON b.variant_id=w.id AND b.id=w.asset_id AND b.kind='image'
      AND b.visibility='public' AND b.completed_at IS NOT NULL AND b.archived_at IS NULL AND b.superseded_at IS NULL
    LEFT JOIN vehicle_listings l ON l.variant_id=w.id AND NOT l.is_demo AND l.publication_state='published'
      AND (l.valid_until IS NULL OR l.valid_until >= (now() AT TIME ZONE 'Europe/Bucharest')::date)
    ${visibleModels}
      AND ($1::text IS NULL OR (m.slug=$1 AND v.slug=$2))
      AND ($3::uuid[] IS NULL OR v.id=ANY($3))
    ORDER BY v.id,w.model_year DESC,w.id`,[path?.[0] ?? null,path?.[1] ?? null,ids ?? null]);
  return groupModels(rows);
}

/** Preserve model and variant ordering when combining joined rows. */
function groupModels(rows: Row[]) {
  const models = new Map<string,Row[]>();
  for(const row of rows){
    if(!models.has(row.id)) models.set(row.id,[]);
    models.get(row.id)!.push(row);
  }
  return Array.from(models.values(),projectModel);
}

/** Expose only public fields and approved media for one model. */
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
  const {typeId,type,segment}=classify(universe,row.discipline);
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
  const brand=publicBrand(row);
  return {
    brand,
    definition:{id,canonicalId:id,brandId:brand.id,slug:row.slug,universe,typeId,type,
      manufacturer,model,segment,year:variants[0].year,image,gallery,accessoryIds:[],verified:false,
      description:row.logo_only?'Fotografia modelului nu este disponibilă. Imaginea prezintă sigla producătorului.':
        row.public_description || 'Fotografie ilustrativă. Confirmă echiparea și culoarea cu echipa EST BIKE.',
      specs:specs(row.technical_specs)},
    listing:{id:row.listing??id,definitionId:id,mode:'enquiry_only',variants,primaryVariantId:variants[0].id,isDemo:false},
  };
}
