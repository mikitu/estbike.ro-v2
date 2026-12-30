export type UniverseId = 'moto' | 'velo' | 'atv-ssv' | 'snow' | 'marine';
export type VehicleType = string;
export type VehicleStatus = 'in-stock' | 'on-order' | 'preorder' | 'confirm' | 'unavailable';
export type TransactionMode = 'quote_required' | 'direct_purchase' | 'availability_confirmation' | 'enquiry_only';
export type VehicleSnapshot = { type: string; manufacturer: string; model: string; year?: string; version?: string; engine?: string };
export type Universe = { slug: UniverseId; name: string; shortName: string };
export type Params = Record<string, string | string[] | undefined>;
export type Options = readonly (readonly [string, string])[];
export type ShopCategory = { id: string; name: string };
export type ProductBrand = { id: string; name: string };
export type Facet = { key: string; title: string; choices: { value: string; label: string; count: number }[] };
export type VehicleBrand={id:string;slug:string;name:string;universeIds:readonly UniverseId[];description:string;extendedDescription?:string;country?:string;relationship?:"demonstration"|"pending"|"confirmed";logo?:string;officialWebsite?:string;aliases?:readonly string[];documents?:readonly VehicleDocument[]};
export type VehicleDefinition=VehicleSnapshot&{
  id:string; canonicalId?:string; brandId:string; slug:string; universe:UniverseId; typeId:string; year:string; segment:string;
  description:string; image:string; gallery:readonly string[]; specs:Record<string,string|number>; verified:false;
  accessoryIds:readonly string[]; oemAccessoryIds?:readonly string[]; documents?:readonly VehicleDocument[];
  detail?: { introduction: string; summary?: string; overviewTitle: string; actionImage?: string; highlights: readonly string[]; features: readonly {title:string;description:string;image?:string;variantIds?:readonly string[]}[] };
  testRideLocationIds?: readonly string[];
};
export type VehicleDocument={id:string;title:string;source:string;language:string;documentType?:string;year?:string;variantIds?:readonly string[];fileSize?:string;version?:string;publicationStatus:"draft"|"verified";url?:string};
export type VehicleCurrency="EUR"|"RON";
export type VehiclePrice={amount:number;currency:VehicleCurrency;original?:number;vat:"unverified"|"included"|"excluded";validUntil?:string};
export type VehicleVariant={
  id:string;version:string;colour:string;year:string;colourId?:string;image?:string;specs?:Record<string,string|number>;price?:VehiclePrice;mode?:TransactionMode;availability:VehicleStatus;
  locationIds:readonly string[];stockQuantity?:number;shopVariantId?:string;inventorySource?:"own"|"supplier"|"incoming"|"demo";verifiedAt?:string;
};
export type VehicleListing={
  id:string;definitionId:string;mode:TransactionMode;price?:VehiclePrice;variants:readonly VehicleVariant[];
  primaryVariantId:string;featuredRank?:number;manufacturerRank?:number;badge?:string;shopProductId?:string;isDemo:boolean;
};
export type VehicleEntry={definition:VehicleDefinition;listing:VehicleListing;brand:VehicleBrand};
