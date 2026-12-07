import Link from "next/link";
import { FileText } from "lucide-react";
import { vehicleBrandPath, vehicleLink } from "../../lib/vehicles/config";
import { mainVariant, type VehicleSearchParams } from "../../lib/vehicles/query";
import type { VehicleBrand, VehicleDocument, VehicleEntry } from "../../lib/vehicles/types";
import { ManufacturerEnquiry } from "./manufacturer-navigation";
import { DetailAccessories } from "./detail-accessories";
import "./vehicle-detail.css";

type LibraryProps = { brand:VehicleBrand; entries:readonly VehicleEntry[]; universe:string; catalogue?:string; params:VehicleSearchParams };
type LibraryDocument = { document:VehicleDocument; models:{ slug:string; name:string; year:string }[] };

export function ManufacturerAccessories({brand, entries, universe, params, catalogue, preferred}:LibraryProps & {preferred?:VehicleEntry}){
  const entry=entries.find(({definition})=>definition.slug===params.model)??preferred??entries[0];
  if(!entry)return <p className="vehicle-panel manufacturer-empty">Catalogul OEM este în pregătire.</p>;
  const variant=entry.listing.variants.find(item=>item.id===params.varianta)
    ??entry.listing.variants.find(item=>item.year===params.an)
    ??mainVariant(entry.listing);
  const years=[...new Set(entry.listing.variants.map(item=>item.year))];

  return <section aria-label={"Catalog OEM "+brand.name}>
    <form className="vehicle-form manufacturer-filters" action={vehicleBrandPath(brand.slug)}>
      <input type="hidden" name="tab" value="accesorii" />
      <input type="hidden" name="univers" value={universe} />
      {catalogue&&<input type="hidden" name="catalog" value={catalogue} />}
      <label>Selectează modelul tău {brand.name}<select key={entry.definition.id} name="model" defaultValue={entry.definition.slug}>
        {entries.map(({definition})=><option key={definition.id} value={definition.slug}>{definition.model} · {definition.year}</option>)}
      </select></label>
      <label>An model<select key={variant.year} name="an" defaultValue={variant.year}>{years.map(year=><option key={year}>{year}</option>)}</select></label>
      <label>Variantă<select key={variant.id} name="varianta" defaultValue={variant.id}>{entry.listing.variants.map(item=><option value={item.id} key={item.id}>{item.version} · {item.colour} · {item.year}</option>)}</select></label>
      <button className="vehicle-button primary" type="submit">Aplică selecția</button>
    </form>
    {Boolean(entry.definition.oemAccessoryIds?.length)?<DetailAccessories key={variant.id} entry={entry} variant={variant} accessorySlugs={entry.definition.oemAccessoryIds} full initialSelection={typeof params.configuratie==="string"?params.configuratie:""} />:<p className="vehicle-panel manufacturer-empty">Momentan nu avem accesorii OEM documentate pentru această configurație.</p>}
    <div className="vehicle-detail-links"><ManufacturerEnquiry brand={brand} universe={entry.definition.universe} topic="accesorii" definitionId={entry.definition.id} variantId={variant.id} /></div>
  </section>;
}

function approvedDocuments(brand:VehicleBrand, entries:readonly VehicleEntry[]){
  const documents=new Map<string,LibraryDocument>();
  const add=(document:VehicleDocument, entry?:VehicleEntry)=>{
    if(document.publicationStatus!=="verified"||!document.url)return;
    const row=documents.get(document.url)??{document,models:[]};
    if(entry&&!row.models.some(model=>model.slug===entry.definition.slug)){
      row.models.push({slug:entry.definition.slug,name:entry.definition.model,year:entry.definition.year});
    }
    documents.set(document.url,row);
  };
  brand.documents?.forEach(document=>add(document));
  entries.forEach(entry=>entry.definition.documents?.forEach(document=>add(document,entry)));
  return [...documents.values()];
}

export function ManufacturerDocuments({brand,entries,params,universe,catalogue}:LibraryProps){
  const documents=approvedDocuments(brand,entries);
  const values=(read:(item:LibraryDocument)=>readonly string[])=>[...new Set(documents.flatMap(read))].sort((a,b)=>a.localeCompare(b,"ro"));
  const facets=[
    {id:"tip-document",label:"Tip document",options:values(({document})=>document.documentType?[document.documentType]:[]),match:({document}:LibraryDocument,value:string)=>document.documentType===value},
    {id:"limba",label:"Limbă",options:values(({document})=>[document.language]),match:({document}:LibraryDocument,value:string)=>document.language===value},
    {id:"an",label:"An model",options:values(({document,models})=>document.year?[document.year]:models.map(model=>model.year)),match:({document,models}:LibraryDocument,value:string)=>document.year===value||(!document.year&&models.some(model=>model.year===value))},
    {id:"versiune",label:"Versiune",options:values(({document})=>document.version?[document.version]:[]),match:({document}:LibraryDocument,value:string)=>document.version===value},
  ];
  const matches=documents.filter(item=>(!params.model||item.models.some(model=>model.slug===params.model))&&facets.every(({id,options,match})=>{
    const value=params[id];
    return typeof value!=="string"||!options.includes(value)||match(item,value);
  }));
  return <section className="manufacturer-library">
    <h2 className="vehicle-title">Documente {brand.name}</h2>
    {documents.length>0&&<form className="vehicle-form manufacturer-filters" action={vehicleBrandPath(brand.slug)}>
      <input type="hidden" name="tab" value="documente" />
      <input type="hidden" name="univers" value={universe} />
      {catalogue&&<input type="hidden" name="catalog" value={catalogue} />}
      <label>Model<select name="model" defaultValue={typeof params.model==="string"?params.model:""}><option value="">Toate modelele</option>{entries.map(({definition})=><option value={definition.slug} key={definition.id}>{definition.model}</option>)}</select></label>
      {facets.filter(({options})=>options.length>0).map(({id,label,options})=><label key={id}>{label}<select name={id} defaultValue={typeof params[id]==="string"?params[id]:""}><option value="">Toate</option>{options.map(option=><option key={option}>{option}</option>)}</select></label>)}
      <button className="vehicle-button primary">Filtrează documentele</button>
    </form>}
    {matches.length>0?<ul className="manufacturer-document-grid">{matches.map(({document,models})=><li className="vehicle-panel manufacturer-document" key={document.url}>
      <FileText aria-hidden="true" /><div><h3>{document.title}</h3>
        <p>{[brand.name,document.documentType,models.map(model=>model.name).join(", "),document.year,document.language,document.fileSize,document.version].filter(Boolean).join(" · ")}</p>
        <p>{document.source}</p>
        <div className="vehicle-detail-links"><a className="vehicle-text" href={document.url}>Vezi documentul</a><a className="vehicle-text" href={document.url} download>Descarcă</a></div>
      </div>
    </li>)}</ul>:<div className="vehicle-panel manufacturer-empty"><p>{documents.length?"Nu există documente pentru filtrele alese.":"Momentan nu sunt publicate documente verificate pentru acest producător."}</p>
      {documents.length>0&&<Link className="vehicle-text" href={vehicleLink({univers:universe,tab:"documente"},vehicleBrandPath(brand.slug))}>Resetează filtrele</Link>}</div>}
  </section>;
}
