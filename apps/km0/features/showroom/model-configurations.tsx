import Link from "next/link";
import { Check,Clock3,Info,Layers3,MoreHorizontal,Plus,Settings2 } from "lucide-react";
import { ActionLink } from "../../components/actions";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable,Pagination } from "../../components/management";
import { SearchInput } from "../../components/search-input";
import { pageQuery } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Swatch } from "../product-workspace/variant-options";
import { ShowroomImage } from "./controls";
import { demoImageUrl,demoAvailability,specificationText } from "./demonstration";
import { Status,type Context } from "./directory";
import { ConfigurationFields,Form } from "./forms";
import { link,money,routes,specificationDisplay,type Configuration,type Model } from "./model";

const essentialFields=["putere","trepte","greutate"];

function MainSpecifications({row,model}:{row:ConfigurationRow;model:Model}) {
  const values={...model.specifications,...row.inheritedSpecifications,...row.specifications};
  const ordered=[...essentialFields.filter(key=>Object.hasOwn(values,key)),...Object.keys(values).filter(key=>!essentialFields.includes(key))];
  const fields=ordered.slice(0,3).map(key=>{
    const [label,value]=row.specificationDefinitions.some(field=>field.key===key)?
      specificationDisplay(row.specificationDefinitions,key,values[key]):specificationText(key,values[key],row.isDemo);
    return label+": "+(key==="trepte"&&typeof values[key]==="number"?values[key]:value);
  });
  return <span className="showroom-configuration-specs">{fields.join(" · ")||"—"}</span>;
}

type ConfigurationRow=Omit<Configuration,"years">;

export async function ModelConfigurations({api,query,model,write,list,preview=false}:Context&{
  model:Model;write:boolean;list:string;preview?:boolean;
}) {
  const variants=!preview&&query.view==="variante";
  const path=routes.models+"/"+model.id;
  const q=preview?undefined:query.q?.trim().slice(0,120)||undefined;
  const page=await api.get("/v1/staff/showroom-manager/configurations",{
    query:{modelId:model.id,q,...(preview?{limit:10,offset:0}:pageQuery(query.offset,query.limit))},
  });
  const state={tab:"configuratii",list,view:variants?"variante":undefined,q};
  const href=(params:Partial<typeof state>&{limit?:string;offset?:string;nou?:string}={})=>link(path,{...state,limit:String(page.limit),...params});
  const returnContext=link("",{...state,offset:String(page.offset),limit:String(page.limit)}).slice(1);
  const canCreate=write;
  const demoRows=new Map(model.demonstration?.variants.map(row=>[row.id,row]));
  const columns=variants?["Variantă","Cod variantă","An model","Publicare","Acțiuni"]:
    ["Configurație","Culoare","An model","Caracteristici principale",...(model.isDemo?["Preț demonstrativ","Disponibilitate"]:["Publicare"]),
      "Acțiuni"];
  const rows=page.items.map(row=>{
    const demo=demoRows.get(row.id);
    const modelColour=row.specifications.colour??row.specifications.culoare;
    const colour=demo?.colour??(typeof modelColour==="string"?modelColour:undefined);
    const rowName=demo?.colour??row.label;
    const target=routes.configurations+"/"+row.id;
    const canEdit=write&&row.status!=="archived";
    const detail=link(target,{fromModel:returnContext});
    const price=demo?.price;
    const availability=demo?.availability;
    const AvailabilityIcon=availability==="preorder"?Clock3:
      availability==="on-order"||availability==="in-stock"?Check:Info;
    const identity=<div className="showroom-identity showroom-configuration-identity" key="identity">
      <ShowroomImage id={demo?.image&&row.assetId===row.modelAssetId?undefined:row.assetId}
        src={demo?.image&&demoImageUrl(demo.image)}/>
      <div><Link className="showroom-identity-link" href={detail}>{rowName}</Link>
        {demo&&<small>{row.label}</small>}</div>
    </div>;
    const actions=<div key="actions" className="showroom-actions showroom-configuration-actions">
      <ActionLink href={detail}>Vezi configurația</ActionLink>
      {(canEdit||row.listingId)&&<details className="showroom-row-menu">
        <summary className="km0-action" aria-label={"Acțiuni pentru "+rowName} title={"Acțiuni pentru "+rowName}><MoreHorizontal size={17}/></summary>
        <div className="table-card">
          {canEdit&&<Link href={link(target,{tab:"identitate",edit:"1",fromModel:returnContext})}>Editează configurația</Link>}
          {row.listingId&&<Link href={routes.listings+"/"+row.listingId}>Vezi listarea</Link>}
        </div>
      </details>}
    </div>;
    const publication=<Status key="status" value={row.status}/>;
    return {key:row.id,cells:variants?[identity,row.code,row.modelYear,publication,actions]:[
      identity,colour?<span className="showroom-configuration-colour" key="colour" role="img" aria-label={colour} title={colour}>
        {colour.split("/").map(part=>part.trim()).filter(Boolean).map((part,index)=><Swatch key={index} colours={[part]}/>)}
      </span>:"—",row.modelYear,<MainSpecifications key="specs" row={row} model={model}/>,
      ...(model.isDemo?[price?money(String(price.amount),price.currency):"—",
        availability?<span key="availability" className="status showroom-configuration-availability" data-availability={availability}>
          <AvailabilityIcon size={15} aria-hidden="true"/>{demoAvailability[availability]}</span>:"—"]: [publication]),actions,
    ]};
  });
  const table=<DataTable columns={columns} rows={rows} label={variants?"Variante":"Configurații"} rowHeaderColumn={0}
    emptyTitle={q?"Niciun rezultat":variants?"Nicio variantă":"Nicio configurație"}
    emptyHint={q?"Încearcă alt nume sau altă culoare.":canCreate?"Adaugă o configurație din antet.":undefined}/>;
  if(preview) return table;
  return <section className="showroom-model-configurations operation-stack" data-demo={model.isDemo||undefined} aria-labelledby="showroom-configurations-title">
    <header className="showroom-configurations-heading">
      <h2 id="showroom-configurations-title">Variante și configurații</h2>
      <p>Consultă configurațiile și variantele modelului, cu specificații și date comerciale disponibile.</p>
      <p>În <strong>Configurații</strong> vezi vehiculul concret, cu anul, culoarea și echiparea lui. În <strong>Variante</strong> vezi aceleași fișe, cu codul și starea de publicare.</p>
      <p>Pe site, clientul alege o configurație. <strong>Listarea comercială</strong> publicată pentru aceasta stabilește prețul, disponibilitatea și dacă vehiculul se poate cumpăra direct sau se cere o ofertă.</p>
    </header>
    <div className="showroom-configurations-toolbar">
      <nav aria-label="Vederi pentru variante și configurații">
        <Link href={href({view:undefined})} className="km0-action" aria-current={!variants?"page":undefined}>
          <Settings2 size={18}/> Configurații ({model.variants})</Link>
        <Link href={href({view:"variante"})} className="km0-action" aria-current={variants?"page":undefined}>
          <Layers3 size={18}/> Variante ({model.variants})</Link>
      </nav>
      {canCreate?<ActionLink primary href={href({nou:"1",offset:String(page.offset)})}><Plus size={16}/> Configurație nouă</ActionLink>:
        model.isDemo&&<small>Configurații demonstrative, disponibile pentru consultare.</small>}
    </div>
    <div className="table-card showroom-configurations-card">
      <FilterToolbar key={state.view??"configuratii"} path={path} label="Căutare configurații" automatic resetHref={href({q:undefined})}>
        <input type="hidden" name="tab" value={state.tab}/>
        {list&&<input type="hidden" name="list" value={list}/>}
        {state.view&&<input type="hidden" name="view" value={state.view}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        <SearchInput name="q" label={variants?"Caută variantă":"Caută configurație"}
          placeholder={variants?"Caută variantă (nume, cod, culoare)…":"Caută configurație (nume, culoare)…"} defaultValue={q} maxLength={120}/>
      </FilterToolbar>
      {table}
      <Pagination base={path} state={state} page={page} resize/>
    </div>
    {canCreate&&query.nou==="1"&&<TaxonomyDrawer title="Configurație nouă" returnTo={href({offset:String(page.offset)})} editable stickyActions>
      <Form kind="configurations" verb="create" tab="" title="Salvează configurația">
        <input name="fromModel" type="hidden" value={returnContext}/>
        <ConfigurationFields model={model}/>
      </Form>
    </TaxonomyDrawer>}
  </section>;
}
