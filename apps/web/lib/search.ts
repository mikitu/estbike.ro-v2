import { articlePath } from "./editorial/links";
import { editorialRepository } from "./repository-editorial";
import { catalogueRepository,findBrand,shopCategories } from "./shop/repository";
import { categoryHref,normalizeSearch,productHref } from "./shop/types";
import { vehicleBrandPath,vehicleLink,vehicleModelPath } from "./vehicles/config";
import { manufacturerContent } from "./vehicles/manufacturers";
import { vehicleRepository } from "./vehicles/data";

import { matchGlobalSearch,type SearchResult } from "./search-match";
export const globalSearchIndex:readonly SearchResult[]=[
  ...catalogueRepository.all().map(item=>({href:productHref(item.slug),name:item.name,category:"Produs" as const,keywords:[findBrand(item.brandId),item.sku,...item.compatibility.map(fit=>fit.manufacturer+" "+fit.model),...Object.values(item.attributes).flat()].join(" ")})),
  ...vehicleRepository.all().map(item=>({href:vehicleModelPath(item.brand.slug,item.definition.slug),name:item.brand.name+" "+item.definition.model,
    category:"Vehicul" as const,keywords:[item.definition.slug,item.definition.segment,item.definition.typeId,item.definition.universe].join(" ")})),
  ...vehicleRepository.brands().map(brand=>({href:vehicleLink({sursa:"global_search"},vehicleBrandPath(brand.slug)),name:brand.name,category:"Producător" as const,
    keywords:vehicleRepository.all().filter(item=>item.brand.id===brand.id).map(item=>item.definition.model).join(" ")})),
  ...shopCategories.map(item=>({href:categoryHref(item.id),name:item.name,category:"Categorie" as const,keywords:item.id})),
  ...editorialRepository.all().map(item=>({href:articlePath(item.slug),name:item.title,category:"Articol" as const,keywords:[...item.tags,...vehicleRepository.brands().filter(brand=>manufacturerContent[brand.id]?.editorialSlugs?.includes(item.slug)).map(brand=>brand.name)].join(" ")})),
];

export function globalSearchResults(query:string){
  const exactBrand=vehicleRepository.brands().find(brand=>normalizeSearch(brand.name)===normalizeSearch(query.trim()));
  const exactResult=exactBrand?globalSearchIndex.find(item=>item.category==="Producător"&&item.name===exactBrand.name):undefined;
  const results=matchGlobalSearch(globalSearchIndex.filter(item=>item.category!=="Produs"),query,8);
  const direct=exactResult?[exactResult,...results.filter(item=>item.href!==exactResult.href)].slice(0,8):results;
  const vehicle=vehicleRepository.all().find(item=>direct.some(result=>result.category==="Vehicul"&&result.href===vehicleModelPath(item.brand.slug,item.definition.slug)));
  const relatedBrands=direct.filter(item=>item.category==="Producător");
  const articles=relatedBrands.flatMap(result=>globalSearchIndex.filter(item=>item.category==="Articol"&&item.keywords.split(" ").includes(result.name))).slice(0,2);
  const accessories=vehicle?.definition.accessoryIds.flatMap(id=>{
    const item=catalogueRepository.getBySlug(id)??catalogueRepository.getById(id);
    return item?[{href:productHref(item.slug),name:item.name,category:"Produs" as const,keywords:"",related:true}]:[];
  })??[];
  return [...new Map([...direct,...accessories.slice(0,3),...articles].map(item=>[item.href,item])).values()];
}
