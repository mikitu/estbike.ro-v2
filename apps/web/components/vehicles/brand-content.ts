import type {UniverseId} from "../../lib/adventure";
import type {VehicleBrand} from "../../lib/vehicles/types";
export type Range={segment:string;photo?:string};
export type RelatedModel={slug:string;name:string;discipline?:string;photo?:string;year?:number;configuration?:string;condition:string};
export type Technology={
  name:string;category:string;summary:string;explanation:string;principle:string;benefits:string;limitations:string;
  photo?:string;alt:string;focus:string;diagram?:string;caption:string;models:RelatedModel[];
};
export type BrandContent={
  ownership?:{summary:string;market:string;source:string;warranty:string;workshop?:string;warrantyPhoto?:string;maintenance:string[];faq:{question:string;answer:string}[]};
  history:string;historyUrl?:string;philosophy:string;philosophyUrl?:string;photo?:string;crop:boolean;
  historyPhoto?:string;cards:Range[];articles:string[];intro?:string;technologies:Technology[];
};
export type BrandProps={brand:VehicleBrand;universe:UniverseId;models:string;content?:BrandContent;illustration:string};
export type OemModel={id:string;slug:string;name:string;years:number[];variants:{id:string;label:string;year:number|null}[]};
export type OemItem={slug:string;variantId:string;name:string;description:string;reference:string;photo?:string;
  category:string;categoryName:string;verdict:"compatible"|"incompatible"|"unknown";conditions:string};
export type OemCatalogue={models:OemModel[];items:OemItem[]};
export type PublicDocument={title:string;reference?:string;description?:string;type:string;language?:string;version?:string;date?:string;
  external?:string;file?:string;bytes?:number;scopes:{model?:string;name?:string;year?:number;generation?:string;variant?:string;label?:string}[]};
export type DocumentCatalogue={models:OemModel[];items:PublicDocument[]};
